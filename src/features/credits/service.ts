import "server-only";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import type { Prisma } from "@/generated/prisma/client";
import { lockOrganization, postCreditTransaction } from "./ledger";
import { AI_EDIT_POLICY_SETTING_KEY, aiEditPolicySchema } from "./policy";
import { creditPackageSchema, grantCreditsSchema, orderDecisionSchema } from "./schemas";

// -----------------------------------------------------------------------------
// Cliente
// -----------------------------------------------------------------------------

/**
 * Pedido de compra de um pacote. Sem meio de pagamento conectado, o pedido fica
 * "aguardando pagamento" e a equipe Azul confirma manualmente; nenhum valor é cobrado aqui.
 */
export async function requestCreditPurchase(actor: Actor, packageId: string): Promise<{ id: string; number: number }> {
  assertCan(actor, "credits:purchase");
  const pack = await db.creditPackage.findFirst({ where: { id: packageId, active: true } });
  if (!pack) throw errors.notFound("Pacote de créditos");
  const client = scopedDb(actor);
  return client.$transaction(async (tx) => {
    const pending = await tx.creditOrder.count({ where: { status: "PENDING_PAYMENT" } });
    if (pending >= 3) throw errors.businessRule("Você já tem 3 pedidos aguardando pagamento. Aguarde a confirmação ou cancele um deles.");
    const order = await tx.creditOrder.create({
      data: {
        organizationId: actor.organizationId,
        packageId: pack.id,
        packageName: pack.name,
        credits: pack.credits,
        priceCents: pack.priceCents,
        requestedById: actor.id,
      },
      select: { id: true, number: true },
    });
    await recordAudit(tx, actor, {
      action: "credit_order.requested",
      entityType: "credit_order",
      entityId: order.id,
      summary: `Pedido de ${pack.credits} créditos (${pack.name})`,
      metadata: { organizationId: actor.organizationId, credits: pack.credits, priceCents: pack.priceCents },
    });
    return order;
  });
}

export async function cancelOwnCreditOrder(actor: Actor, orderId: string): Promise<void> {
  assertCan(actor, "credits:purchase");
  await scopedDb(actor).$transaction(async (tx) => {
    const order = await tx.creditOrder.findFirst({ where: { id: orderId } });
    if (!order) throw errors.notFound("Pedido");
    if (order.status !== "PENDING_PAYMENT") throw errors.businessRule("Só é possível cancelar pedidos aguardando pagamento.");
    await tx.creditOrder.update({
      where: { id: orderId },
      data: { status: "CANCELED", decidedAt: new Date(), decidedById: actor.id, decisionNote: "Cancelado pelo cliente" },
    });
    await recordAudit(tx, actor, {
      action: "credit_order.canceled",
      entityType: "credit_order",
      entityId: orderId,
      summary: `Pedido #${order.number} cancelado pelo cliente`,
    });
  });
}

// -----------------------------------------------------------------------------
// Equipe Azul
// -----------------------------------------------------------------------------

/** Confirma o pagamento (registrado fora da plataforma) e credita o pacote. */
export async function confirmCreditOrder(actor: Actor, orderId: string, input: unknown): Promise<void> {
  assertCan(actor, "platform_credits:manage");
  const { note } = orderDecisionSchema.parse(input);
  await db.$transaction(async (tx) => {
    const order = await tx.creditOrder.findUnique({ where: { id: orderId } });
    if (!order) throw errors.notFound("Pedido");
    await lockOrganization(tx, order.organizationId);
    const changed = await tx.creditOrder.updateMany({
      where: { id: orderId, status: "PENDING_PAYMENT" },
      data: { status: "PAID", decidedAt: new Date(), decidedById: actor.id, decisionNote: note || null },
    });
    if (changed.count === 0) throw errors.businessRule("Este pedido já foi decidido.");
    const balance = await postCreditTransaction(tx, {
      organizationId: order.organizationId,
      type: "PURCHASE",
      amount: order.credits,
      description: `Compra do pacote ${order.packageName} (pedido #${order.number})`,
      referenceType: "credit_order",
      referenceId: order.id,
      actorId: actor.id,
    });
    await recordAudit(tx, actor, {
      action: "credit_order.paid",
      entityType: "credit_order",
      entityId: orderId,
      summary: `Pedido #${order.number} confirmado: +${order.credits} créditos`,
      metadata: { organizationId: order.organizationId, balance },
    });
  });
}

export async function rejectCreditOrder(actor: Actor, orderId: string, input: unknown): Promise<void> {
  assertCan(actor, "platform_credits:manage");
  const { note } = orderDecisionSchema.parse(input);
  await db.$transaction(async (tx) => {
    const order = await tx.creditOrder.findUnique({ where: { id: orderId } });
    if (!order) throw errors.notFound("Pedido");
    const changed = await tx.creditOrder.updateMany({
      where: { id: orderId, status: "PENDING_PAYMENT" },
      data: { status: "CANCELED", decidedAt: new Date(), decidedById: actor.id, decisionNote: note || null },
    });
    if (changed.count === 0) throw errors.businessRule("Este pedido já foi decidido.");
    await recordAudit(tx, actor, {
      action: "credit_order.canceled",
      entityType: "credit_order",
      entityId: orderId,
      summary: `Pedido #${order.number} cancelado pela equipe`,
      metadata: { organizationId: order.organizationId },
    });
  });
}

/** Crédito de cortesia (positivo) ou ajuste (negativo) lançado pela equipe Azul. */
export async function grantCredits(actor: Actor, organizationId: string, input: unknown): Promise<{ balance: number }> {
  assertCan(actor, "platform_credits:manage");
  const data = grantCreditsSchema.parse(input);
  return db.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({ where: { id: organizationId }, select: { id: true, kind: true } });
    if (!organization || organization.kind !== "CUSTOMER") throw errors.notFound("Empresa cliente", true);
    await lockOrganization(tx, organizationId);
    const balance = await postCreditTransaction(tx, {
      organizationId,
      type: data.amount > 0 ? "GRANT" : "ADJUSTMENT",
      amount: data.amount,
      description: data.description,
      actorId: actor.id,
    });
    await recordAudit(tx, actor, {
      action: "credits.granted",
      entityType: "organization",
      entityId: organizationId,
      summary: `${data.amount > 0 ? "+" : ""}${data.amount} créditos: ${data.description}`,
      metadata: { amount: data.amount, balance },
    });
    return { balance };
  });
}

export async function saveCreditPackage(actor: Actor, packageId: string | null, input: unknown): Promise<{ id: string }> {
  assertCan(actor, "platform_credits:manage");
  const data = creditPackageSchema.parse(input);
  const values = { name: data.name, credits: data.credits, priceCents: data.price, active: data.active };
  return db.$transaction(async (tx) => {
    const saved = packageId
      ? await tx.creditPackage.update({ where: { id: packageId }, data: values, select: { id: true } })
      : await tx.creditPackage.create({
          data: { ...values, position: (await tx.creditPackage.count()) + 1 },
          select: { id: true },
        });
    await recordAudit(tx, actor, {
      action: packageId ? "credit_package.updated" : "credit_package.created",
      entityType: "credit_package",
      entityId: saved.id,
      summary: `Pacote ${data.name}: ${data.credits} créditos`,
      metadata: values,
    });
    return saved;
  });
}

export async function updateAiEditPolicy(actor: Actor, input: unknown): Promise<void> {
  assertCan(actor, "platform_credits:manage");
  const policy = aiEditPolicySchema.parse(input);
  await db.$transaction(async (tx) => {
    await tx.systemSetting.upsert({
      where: { key: AI_EDIT_POLICY_SETTING_KEY },
      create: { key: AI_EDIT_POLICY_SETTING_KEY, value: policy as Prisma.InputJsonValue, updatedById: actor.id },
      update: { value: policy as Prisma.InputJsonValue, updatedById: actor.id },
    });
    await recordAudit(tx, actor, {
      action: "ai_edit_policy.updated",
      entityType: "system_setting",
      entityId: AI_EDIT_POLICY_SETTING_KEY,
      summary: "Regra de cobrança das edições da IA alterada",
      metadata: policy,
    });
  });
}
