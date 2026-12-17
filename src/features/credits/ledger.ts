import "server-only";
import type { DbClient } from "@/core/database/client";
import { errors } from "@/core/errors/app-error";
import type { CreditTransactionType } from "@/generated/prisma/enums";
import { AI_EDIT_POLICY_SETTING_KEY, monthStartBrt, parseAiEditPolicy, type AiEditPolicy } from "./policy";

/** Trava a linha da empresa até o fim da transação (saldo e cota grátis sem corrida). */
export async function lockOrganization(tx: DbClient, organizationId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId}::uuid FOR UPDATE`;
}

/**
 * Lança um movimento no extrato e atualiza o saldo, na mesma transação.
 * Débitos nunca deixam o saldo negativo.
 */
export async function postCreditTransaction(
  tx: DbClient,
  input: {
    organizationId: string;
    type: CreditTransactionType;
    amount: number;
    description: string;
    referenceType?: string;
    referenceId?: string;
    actorId?: string | null;
  },
): Promise<number> {
  if (!Number.isInteger(input.amount) || input.amount === 0) throw errors.validation({ amount: ["Informe uma quantidade diferente de zero."] });
  if (input.amount < 0) {
    const updated = await tx.organization.updateMany({
      where: { id: input.organizationId, creditBalance: { gte: -input.amount } },
      data: { creditBalance: { increment: input.amount } },
    });
    if (updated.count === 0) {
      throw errors.businessRule("Créditos insuficientes. Compre um pacote em IA > Créditos para continuar.");
    }
  } else {
    await tx.organization.update({ where: { id: input.organizationId }, data: { creditBalance: { increment: input.amount } } });
  }
  const { creditBalance } = await tx.organization.findUniqueOrThrow({
    where: { id: input.organizationId },
    select: { creditBalance: true },
  });
  await tx.creditTransaction.create({
    data: {
      organizationId: input.organizationId,
      type: input.type,
      amount: input.amount,
      balanceAfter: creditBalance,
      description: input.description.slice(0, 300),
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      actorId: input.actorId ?? null,
    },
  });
  return creditBalance;
}

export async function getAiEditPolicy(client: DbClient): Promise<AiEditPolicy> {
  const setting = await client.systemSetting.findUnique({ where: { key: AI_EDIT_POLICY_SETTING_KEY } });
  return parseAiEditPolicy(setting?.value);
}

/** Edições básicas grátis já usadas no mês corrente (horário de Brasília). */
export async function freeEditsUsedThisMonth(client: DbClient, organizationId: string, now = new Date()): Promise<number> {
  return client.organizationAgentRevision.count({
    where: { organizationId, kind: "BASIC", creditsSpent: 0, createdAt: { gte: monthStartBrt(now) } },
  });
}
