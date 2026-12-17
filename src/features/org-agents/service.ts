import "server-only";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { db } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { AppError, errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { freeEditsUsedThisMonth, getAiEditPolicy, lockOrganization, postCreditTransaction } from "@/features/credits/ledger";
import { quoteEdit } from "@/features/credits/policy";
import type { QuizAnswers } from "@/features/onboarding/quiz";
import { agentDefaultsFromAnswers } from "@/features/onboarding/quiz";
import type { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import {
  EDIT_CATALOG,
  EMPTY_AGENT_CONFIG,
  agentEditSchema,
  applyAgentEdit,
  editTier,
  readAgentConfig,
  type AgentConfig,
} from "./config";

const newId = () => crypto.randomUUID().slice(0, 12);
const json = (value: unknown) => value as Prisma.InputJsonValue;

// -----------------------------------------------------------------------------
// Contratação (equipe Azul)
// -----------------------------------------------------------------------------

export const contractAgentSchema = z.object({
  baseAgentId: z.uuid("Escolha a agente."),
  displayName: z.string().trim().min(2, "Informe o nome.").max(80),
  purpose: z.string().trim().max(300).optional().default(""),
});

/** Contrata uma agente do catálogo para uma empresa cliente. */
export async function contractAgent(actor: Actor, organizationId: string, input: unknown): Promise<{ id: string }> {
  assertCan(actor, "platform_orgs:manage");
  const data = contractAgentSchema.parse(input);
  return db.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, kind: true, onboardingCompletedAt: true, profile: { select: { answers: true } } },
    });
    if (!organization || organization.kind !== "CUSTOMER") throw errors.notFound("Empresa cliente", true);
    const base = await tx.agent.findFirst({ where: { id: data.baseAgentId, removedFromSourceAt: null } });
    if (!base) throw errors.validation({ baseAgentId: ["Agente indisponível no catálogo."] });
    if (await tx.organizationAgent.count({ where: { organizationId, baseAgentId: base.id } })) {
      throw errors.conflict("Esta empresa já contratou essa agente.", { baseAgentId: ["Já contratada."] });
    }
    // Se o quiz já foi respondido, a agente nasce com o tom, horário e FAQ da empresa.
    const answers = organization.onboardingCompletedAt ? (organization.profile?.answers as QuizAnswers | undefined) : undefined;
    const config: AgentConfig = answers ? agentDefaultsFromAnswers(answers, EMPTY_AGENT_CONFIG, newId) : EMPTY_AGENT_CONFIG;
    const agent = await tx.organizationAgent.create({
      data: {
        organizationId,
        baseAgentId: base.id,
        displayName: data.displayName,
        purpose: data.purpose || null,
        config: json(config),
        contractedById: actor.id,
      },
      select: { id: true },
    });
    await tx.organizationAgentRevision.create({
      data: {
        organizationId,
        agentId: agent.id,
        version: 1,
        kind: "CONTRACT",
        config: json(config),
        summary: `Agente contratada (base: ${base.name})`,
        actorId: actor.id,
      },
    });
    await recordAudit(tx, actor, {
      action: "org_agent.contracted",
      entityType: "organization_agent",
      entityId: agent.id,
      summary: `${data.displayName} (${base.name}) contratada`,
      metadata: { organizationId, baseAgentId: base.id },
    });
    return agent;
  });
}

// -----------------------------------------------------------------------------
// Cliente
// -----------------------------------------------------------------------------

const statusSchema = z.enum(["ACTIVE", "PAUSED"]);

export async function setOrganizationAgentStatus(actor: Actor, agentId: string, input: unknown): Promise<void> {
  assertCan(actor, "org_agents:configure");
  const status = statusSchema.parse(input);
  await scopedDb(actor).$transaction(async (tx) => {
    const agent = await tx.organizationAgent.findFirst({ where: { id: agentId }, select: { id: true, status: true, displayName: true } });
    if (!agent) throw errors.notFound("Agente", true);
    if (agent.status === status) return;
    await tx.organizationAgent.update({ where: { id: agentId }, data: { status } });
    await recordAudit(tx, actor, {
      action: "org_agent.status_changed",
      entityType: "organization_agent",
      entityId: agentId,
      summary: `${agent.displayName}: ${status === "ACTIVE" ? "ativada" : "pausada"}`,
      changes: { status: { from: agent.status, to: status } },
      metadata: { organizationId: actor.organizationId },
    });
  });
}

export async function setOrganizationAgentWhatsapp(actor: Actor, agentId: string, enabled: boolean): Promise<void> {
  assertCan(actor, "whatsapp:manage");
  await scopedDb(actor).$transaction(async (tx) => {
    const agent = await tx.organizationAgent.findFirst({ where: { id: agentId }, select: { id: true, displayName: true } });
    if (!agent) throw errors.notFound("Agente", true);
    await tx.organizationAgent.update({ where: { id: agentId }, data: { whatsappEnabled: enabled } });
    await recordAudit(tx, actor, {
      action: "org_agent.whatsapp_changed",
      entityType: "organization_agent",
      entityId: agentId,
      summary: `${agent.displayName}: WhatsApp ${enabled ? "habilitado" : "desabilitado"}`,
      metadata: { organizationId: actor.organizationId },
    });
  });
}

export type AgentEditResult = {
  version: number;
  summary: string;
  tier: "BASIC" | "ADVANCED";
  creditsSpent: number;
  balance: number;
  freeRemaining: number;
};

/**
 * Aplica uma edição a uma agente contratada.
 * Básica: grátis até o limite mensal, depois cobra; avançada: sempre cobra.
 * Tudo numa transação com a empresa travada: versão, extrato e saldo ficam consistentes.
 */
export async function editOrganizationAgent(
  actor: Actor,
  agentId: string,
  input: unknown,
  options: { tx?: DbClient; expectedVersion?: number } = {},
): Promise<AgentEditResult> {
  assertCan(actor, "org_agents:configure");
  const edit = agentEditSchema.parse(input);
  const tier = editTier(edit);

  const run = async (tx: DbClient): Promise<AgentEditResult> => {
    await lockOrganization(tx, actor.organizationId);
    const agent = await tx.organizationAgent.findFirst({
      where: { id: agentId },
      select: { id: true, displayName: true, version: true, config: true },
    });
    if (!agent) throw errors.notFound("Agente", true);
    if (options.expectedVersion !== undefined && options.expectedVersion !== agent.version) {
      throw errors.conflict("A agente foi alterada por outra pessoa. Recarregue a página e tente de novo.");
    }

    let applied: { config: AgentConfig; summary: string };
    try {
      applied = applyAgentEdit(readAgentConfig(agent.config), edit, newId);
    } catch (error) {
      throw new AppError("BUSINESS_RULE", error instanceof Error ? error.message : "Edição inválida.");
    }

    // Em sequência: consultas paralelas na mesma transação não são suportadas pelo driver.
    const organization = await tx.organization.findUniqueOrThrow({
      where: { id: actor.organizationId },
      select: { creditBalance: true, freeEditsPerMonth: true },
    });
    const policy = await getAiEditPolicy(tx);
    const freeUsed = await freeEditsUsedThisMonth(tx, actor.organizationId);
    const quote = quoteEdit({ kind: tier, freeUsedThisMonth: freeUsed, policy, organizationFreeLimit: organization.freeEditsPerMonth });
    const version = agent.version + 1;

    let balance = organization.creditBalance;
    if (quote.cost > 0) {
      balance = await postCreditTransaction(tx, {
        organizationId: actor.organizationId,
        type: "CONSUMPTION",
        amount: -quote.cost,
        description: `${EDIT_CATALOG[edit.type].label} — ${agent.displayName} (v${version})`,
        referenceType: "organization_agent",
        referenceId: agent.id,
        actorId: actor.id,
      });
    }

    await tx.organizationAgent.update({ where: { id: agent.id }, data: { config: json(applied.config), version } });
    await tx.organizationAgentRevision.create({
      data: {
        organizationId: actor.organizationId,
        agentId: agent.id,
        version,
        kind: tier,
        config: json(applied.config),
        changes: json({ type: edit.type }),
        summary: applied.summary.slice(0, 300),
        creditsSpent: quote.cost,
        actorId: actor.id,
      },
    });
    await recordAudit(tx, actor, {
      action: "org_agent.edited",
      entityType: "organization_agent",
      entityId: agent.id,
      summary: `${agent.displayName}: ${applied.summary}`.slice(0, 500),
      metadata: { organizationId: actor.organizationId, version, tier, creditsSpent: quote.cost, editType: edit.type },
    });
    return {
      version,
      summary: applied.summary,
      tier,
      creditsSpent: quote.cost,
      balance,
      freeRemaining: tier === "BASIC" ? quote.freeRemaining : Math.max(0, quote.freeLimit - freeUsed),
    };
  };

  return options.tx ? run(options.tx) : scopedDb(actor).$transaction(run);
}

/** Após o quiz: preenche os campos vazios das agentes já contratadas (sem custo). */
export async function applyOnboardingDefaultsToAgents(tx: DbClient, actor: Actor, answers: QuizAnswers): Promise<number> {
  const agents = await tx.organizationAgent.findMany({ select: { id: true, version: true, config: true } });
  let updated = 0;
  for (const agent of agents) {
    const current = readAgentConfig(agent.config);
    const next = agentDefaultsFromAnswers(answers, current, newId);
    if (JSON.stringify(next) === JSON.stringify(current)) continue;
    const version = agent.version + 1;
    await tx.organizationAgent.update({ where: { id: agent.id }, data: { config: json(next), version } });
    await tx.organizationAgentRevision.create({
      data: {
        organizationId: actor.organizationId,
        agentId: agent.id,
        version,
        kind: "ADMIN",
        config: json(next),
        summary: "Configuração inicial a partir do quiz da empresa",
        actorId: actor.id,
      },
    });
    updated++;
  }
  return updated;
}
