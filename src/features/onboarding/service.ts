import "server-only";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { AppError, errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { applyOnboardingDefaultsToAgents } from "@/features/org-agents/service";
import type { Prisma } from "@/generated/prisma/client";
import { QUIZ_STEPS, QUIZ_VERSION, findStep, knowledgeFromAnswers, stepSchema, validateAllAnswers, type QuizAnswers } from "./quiz";

const json = (value: unknown) => value as Prisma.InputJsonValue;

export async function getOnboardingState(scope: TenantScope) {
  const [organization, profile] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: scope.organizationId },
      select: { name: true, tradeName: true, kind: true, onboardingCompletedAt: true },
    }),
    scopedDb(scope).organizationProfile.findFirst({}),
  ]);
  const answers = (profile?.answers ?? {}) as QuizAnswers;
  if (!("tradeName" in answers) && (organization.tradeName || organization.name)) {
    answers.tradeName = organization.tradeName ?? organization.name;
  }
  return {
    organization,
    answers,
    currentStep: Math.min(profile?.currentStep ?? 0, QUIZ_STEPS.length - 1),
    completed: Boolean(organization.onboardingCompletedAt),
  };
}

function assertCanAnswer(actor: Actor) {
  assertCan(actor, "onboarding:complete");
  if (actor.organizationKind !== "CUSTOMER") throw errors.businessRule("O quiz é exclusivo das empresas clientes.");
}

/** Salva as respostas de um passo (rascunho). Pode ser chamado várias vezes. */
export async function saveOnboardingStep(actor: Actor, stepId: string, input: unknown): Promise<{ nextStep: number }> {
  assertCanAnswer(actor);
  const step = findStep(stepId);
  if (!step) throw errors.notFound("Passo do quiz");
  const values = stepSchema(step).parse(input);
  const index = QUIZ_STEPS.indexOf(step);
  const client = scopedDb(actor);
  return client.$transaction(async (tx) => {
    const organization = await tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { onboardingCompletedAt: true } });
    if (organization.onboardingCompletedAt) throw errors.businessRule("O quiz já foi concluído. Edite as informações em IA > Base de conhecimento.");
    const current = await tx.organizationProfile.findFirst({});
    const answers = { ...((current?.answers ?? {}) as QuizAnswers), ...values };
    const nextStep = Math.min(index + 1, QUIZ_STEPS.length - 1);
    await tx.organizationProfile.upsert({
      where: { organizationId: actor.organizationId },
      create: { organizationId: actor.organizationId, quizVersion: QUIZ_VERSION, answers: json(answers), currentStep: nextStep },
      update: { answers: json(answers), quizVersion: QUIZ_VERSION, currentStep: Math.max(current?.currentStep ?? 0, nextStep) },
    });
    return { nextStep };
  });
}

/**
 * Conclui o quiz (uma única vez por empresa): valida tudo, gera a base de conhecimento,
 * aplica o ponto de partida às agentes contratadas e libera o painel.
 */
export async function completeOnboarding(actor: Actor): Promise<{ knowledgeEntries: number; agentsUpdated: number }> {
  assertCanAnswer(actor);
  const client = scopedDb(actor);
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${actor.organizationId}::uuid FOR UPDATE`;
    const organization = await tx.organization.findUniqueOrThrow({
      where: { id: actor.organizationId },
      select: { onboardingCompletedAt: true, tradeName: true },
    });
    if (organization.onboardingCompletedAt) throw errors.businessRule("O quiz já foi concluído.");
    const profile = await tx.organizationProfile.findFirst({});
    const validation = validateAllAnswers((profile?.answers ?? {}) as QuizAnswers);
    if (!validation.ok) {
      const step = findStep(validation.stepId);
      throw new AppError("VALIDATION", `Revise o passo "${step?.title ?? validation.stepId}" antes de concluir.`, validation.fieldErrors);
    }
    const answers = validation.answers;
    const drafts = knowledgeFromAnswers(answers);
    for (const draft of drafts) {
      await tx.knowledgeEntry.upsert({
        where: { organizationId_sourceKey: { organizationId: actor.organizationId, sourceKey: draft.sourceKey } },
        create: {
          organizationId: actor.organizationId,
          sourceKey: draft.sourceKey,
          kind: draft.kind,
          title: draft.title,
          content: draft.content,
          source: "ONBOARDING",
          createdById: actor.id,
        },
        update: { kind: draft.kind, title: draft.title, content: draft.content },
      });
    }
    const agentsUpdated = await applyOnboardingDefaultsToAgents(tx, actor, answers);
    const now = new Date();
    await tx.organizationProfile.update({
      where: { organizationId: actor.organizationId },
      data: { answers: json(answers), submittedAt: now, quizVersion: QUIZ_VERSION },
    });
    const tradeName = typeof answers.tradeName === "string" ? answers.tradeName : null;
    await tx.organization.update({
      where: { id: actor.organizationId },
      data: { onboardingCompletedAt: now, onboardingCompletedById: actor.id, ...(tradeName ? { tradeName } : {}) },
    });
    await recordAudit(tx, actor, {
      action: "onboarding.completed",
      entityType: "organization",
      entityId: actor.organizationId,
      summary: "Quiz do primeiro acesso concluído",
      metadata: { knowledgeEntries: drafts.length, agentsUpdated, quizVersion: QUIZ_VERSION },
    });
    return { knowledgeEntries: drafts.length, agentsUpdated };
  });
}
