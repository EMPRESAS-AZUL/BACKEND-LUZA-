import "server-only";
import { db } from "@/core/database/client";
import type { Prisma } from "@/generated/prisma/client";
import { PAGE_SIZE } from "@/lib/search-params";

export type OrganizationFilters = { q?: string; status?: "ACTIVE" | "SUSPENDED"; onboarding?: "pendente" | "concluido"; page: number };

/** Equipe Azul: empresas clientes. */
export async function listCustomerOrganizations(filters: OrganizationFilters) {
  const where: Prisma.OrganizationWhereInput = {
    kind: "CUSTOMER",
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.onboarding === "pendente" ? { onboardingCompletedAt: null } : {}),
    ...(filters.onboarding === "concluido" ? { onboardingCompletedAt: { not: null } } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { tradeName: { contains: filters.q, mode: "insensitive" } },
            { document: { contains: filters.q.replace(/\D/g, "") || filters.q } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    db.organization.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        tradeName: true,
        document: true,
        status: true,
        creditBalance: true,
        onboardingCompletedAt: true,
        createdAt: true,
        _count: { select: { users: true, agents: true } },
        whatsappChannel: { select: { status: true } },
      },
    }),
    db.organization.count({ where }),
  ]);
  return { items, total };
}

export async function getCustomerOrganization(id: string) {
  const organization = await db.organization.findFirst({
    where: { id, kind: "CUSTOMER" },
    select: {
      id: true,
      slug: true,
      name: true,
      tradeName: true,
      document: true,
      email: true,
      phone: true,
      status: true,
      creditBalance: true,
      freeEditsPerMonth: true,
      onboardingCompletedAt: true,
      onboardingCompletedBy: { select: { name: true } },
      createdAt: true,
      whatsappChannel: { select: { status: true, phoneNumber: true, requestedAt: true } },
    },
  });
  if (!organization) return null;
  const [users, agents, transactions, knowledgeCount, openTickets] = await Promise.all([
    db.user.findMany({
      where: { organizationId: id, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        mustChangePassword: true,
        lastLoginAt: true,
        roles: { select: { role: { select: { key: true, name: true } } } },
      },
    }),
    db.organizationAgent.findMany({
      where: { organizationId: id },
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true, status: true, version: true, baseAgent: { select: { name: true } } },
    }),
    db.creditTransaction.findMany({
      where: { organizationId: id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, type: true, amount: true, balanceAfter: true, description: true, createdAt: true },
    }),
    db.knowledgeEntry.count({ where: { organizationId: id, active: true } }),
    db.supportTicket.count({ where: { organizationId: id, status: { in: ["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER"] } } }),
  ]);
  return { ...organization, users, agents, transactions, knowledgeCount, openTickets };
}

export async function getPlatformOverview() {
  const [customers, pendingOnboarding, pendingOrders, openTickets] = await Promise.all([
    db.organization.count({ where: { kind: "CUSTOMER", status: "ACTIVE" } }),
    db.organization.count({ where: { kind: "CUSTOMER", status: "ACTIVE", onboardingCompletedAt: null } }),
    db.creditOrder.count({ where: { status: "PENDING_PAYMENT" } }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER"] } } }),
  ]);
  return { customers, pendingOnboarding, pendingOrders, openTickets };
}
