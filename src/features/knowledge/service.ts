import "server-only";
import { z } from "zod";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";

export const KNOWLEDGE_KIND_LABEL = {
  COMPANY: "Empresa",
  PRODUCTS: "Produtos e serviços",
  AUDIENCE: "Público",
  SERVICE: "Atendimento",
  TONE: "Tom de voz",
  GOALS: "Objetivos",
  FAQ: "Perguntas frequentes",
  POLICIES: "Políticas",
  RESTRICTIONS: "Restrições",
  CONTACT: "Contato humano",
  OTHER: "Outros",
} as const;

export const KNOWLEDGE_KIND_VALUES = Object.keys(KNOWLEDGE_KIND_LABEL) as (keyof typeof KNOWLEDGE_KIND_LABEL)[];

export const knowledgeEntrySchema = z.object({
  kind: z.enum(KNOWLEDGE_KIND_VALUES as [keyof typeof KNOWLEDGE_KIND_LABEL, ...(keyof typeof KNOWLEDGE_KIND_LABEL)[]]),
  title: z.string().trim().min(2, "Informe o título.").max(200),
  content: z.string().trim().min(2, "Escreva o conteúdo.").max(8000, "Use no máximo 8.000 caracteres."),
});

/** Limite de entradas por empresa (mantém o contexto das agentes enxuto). */
export const MAX_KNOWLEDGE_ENTRIES = 100;

export async function listKnowledge(scope: TenantScope, options: { activeOnly?: boolean } = {}) {
  return scopedDb(scope).knowledgeEntry.findMany({
    where: options.activeOnly ? { active: true } : {},
    orderBy: [{ active: "desc" }, { kind: "asc" }, { createdAt: "asc" }],
    select: { id: true, kind: true, title: true, content: true, source: true, active: true, updatedAt: true },
  });
}

export async function saveKnowledgeEntry(actor: Actor, entryId: string | null, input: unknown): Promise<{ id: string }> {
  assertCan(actor, "knowledge:manage");
  const data = knowledgeEntrySchema.parse(input);
  return scopedDb(actor).$transaction(async (tx) => {
    let saved: { id: string };
    if (entryId) {
      const current = await tx.knowledgeEntry.findFirst({ where: { id: entryId }, select: { id: true } });
      if (!current) throw errors.notFound("Entrada", true);
      saved = await tx.knowledgeEntry.update({ where: { id: entryId }, data, select: { id: true } });
    } else {
      if ((await tx.knowledgeEntry.count()) >= MAX_KNOWLEDGE_ENTRIES) {
        throw errors.businessRule(`Limite de ${MAX_KNOWLEDGE_ENTRIES} entradas atingido. Junte ou remova entradas antigas.`);
      }
      saved = await tx.knowledgeEntry.create({
        data: { ...data, organizationId: actor.organizationId, source: "MANUAL", createdById: actor.id },
        select: { id: true },
      });
    }
    await recordAudit(tx, actor, {
      action: entryId ? "knowledge.updated" : "knowledge.created",
      entityType: "knowledge_entry",
      entityId: saved.id,
      summary: `Base de conhecimento: ${data.title}`,
      metadata: { organizationId: actor.organizationId, kind: data.kind },
    });
    return saved;
  });
}

export async function setKnowledgeEntryActive(actor: Actor, entryId: string, active: boolean): Promise<void> {
  assertCan(actor, "knowledge:manage");
  await scopedDb(actor).$transaction(async (tx) => {
    const entry = await tx.knowledgeEntry.findFirst({ where: { id: entryId }, select: { id: true, title: true } });
    if (!entry) throw errors.notFound("Entrada", true);
    await tx.knowledgeEntry.update({ where: { id: entryId }, data: { active } });
    await recordAudit(tx, actor, {
      action: "knowledge.status_changed",
      entityType: "knowledge_entry",
      entityId: entryId,
      summary: `${entry.title}: ${active ? "ativada" : "desativada"}`,
      metadata: { organizationId: actor.organizationId },
    });
  });
}

/** Só entradas manuais podem ser excluídas; as do quiz podem ser editadas ou desativadas. */
export async function deleteKnowledgeEntry(actor: Actor, entryId: string): Promise<void> {
  assertCan(actor, "knowledge:manage");
  await scopedDb(actor).$transaction(async (tx) => {
    const entry = await tx.knowledgeEntry.findFirst({ where: { id: entryId }, select: { id: true, title: true, source: true } });
    if (!entry) throw errors.notFound("Entrada", true);
    if (entry.source !== "MANUAL") throw errors.businessRule("Entradas do quiz não são excluídas: edite ou desative.");
    await tx.knowledgeEntry.delete({ where: { id: entryId } });
    await recordAudit(tx, actor, {
      action: "knowledge.deleted",
      entityType: "knowledge_entry",
      entityId: entryId,
      summary: `Base de conhecimento: ${entry.title} excluída`,
      metadata: { organizationId: actor.organizationId },
    });
  });
}
