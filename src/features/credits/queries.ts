import "server-only";
import { db } from "@/core/database/client";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { PAGE_SIZE } from "@/lib/search-params";
import { freeEditsUsedThisMonth, getAiEditPolicy } from "./ledger";
import { quoteEdit } from "./policy";

export async function getCreditOverview(scope: TenantScope) {
  const [organization, policy, freeUsed] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: scope.organizationId },
      select: { creditBalance: true, freeEditsPerMonth: true },
    }),
    getAiEditPolicy(db),
    freeEditsUsedThisMonth(db, scope.organizationId),
  ]);
  const freeLimit = organization.freeEditsPerMonth ?? policy.freeBasicEditsPerMonth;
  const nextBasic = quoteEdit({ kind: "BASIC", freeUsedThisMonth: freeUsed, policy, organizationFreeLimit: organization.freeEditsPerMonth });
  return {
    balance: organization.creditBalance,
    policy,
    freeLimit,
    freeUsed,
    freeRemaining: Math.max(0, freeLimit - freeUsed),
    nextBasicCost: nextBasic.cost,
    advancedCost: policy.advancedEditCost,
  };
}

export async function listCreditTransactions(scope: TenantScope, page = 1) {
  const client = scopedDb(scope);
  const [items, total] = await Promise.all([
    client.creditTransaction.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        type: true,
        amount: true,
        balanceAfter: true,
        description: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
    }),
    client.creditTransaction.count(),
  ]);
  return { items, total };
}

export async function listCreditPackages(options: { activeOnly?: boolean } = {}) {
  return db.creditPackage.findMany({
    where: options.activeOnly ? { active: true } : {},
    orderBy: [{ position: "asc" }, { credits: "asc" }],
    select: { id: true, name: true, credits: true, priceCents: true, active: true },
  });
}

export async function listOwnCreditOrders(scope: TenantScope) {
  return scopedDb(scope).creditOrder.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      number: true,
      packageName: true,
      credits: true,
      priceCents: true,
      status: true,
      createdAt: true,
      decidedAt: true,
      decisionNote: true,
      requestedBy: { select: { name: true } },
    },
  });
}

/** Equipe Azul: pedidos de todas as empresas. */
export async function listAllCreditOrders(filters: { status?: "PENDING_PAYMENT" | "PAID" | "CANCELED"; organizationId?: string } = {}) {
  return db.creditOrder.findMany({
    where: { ...(filters.status ? { status: filters.status } : {}), ...(filters.organizationId ? { organizationId: filters.organizationId } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      number: true,
      packageName: true,
      credits: true,
      priceCents: true,
      status: true,
      createdAt: true,
      decidedAt: true,
      decisionNote: true,
      organization: { select: { id: true, name: true, tradeName: true } },
      requestedBy: { select: { name: true, email: true } },
      decidedBy: { select: { name: true } },
    },
  });
}
