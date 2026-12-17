import "server-only";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { can } from "@/core/permissions/access";
import { PLATFORM_ORGANIZATION_ID } from "@/features/organizations/constants";
import type { Prisma } from "@/generated/prisma/client";
import type { TicketStatus } from "@/generated/prisma/enums";
import { PAGE_SIZE } from "@/lib/search-params";

export type TicketFilters = { status?: TicketStatus | "abertos"; q?: string; organizationId?: string; page: number };

const OPEN_STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER"];

export async function listTickets(actor: Actor, filters: TicketFilters) {
  const staff = can(actor, "support:manage");
  const client = staff ? db : scopedDb(actor);
  const where: Prisma.SupportTicketWhereInput = {
    AND: [
      filters.status === "abertos" ? { status: { in: OPEN_STATUSES } } : filters.status ? { status: filters.status } : {},
      staff && filters.organizationId ? { organizationId: filters.organizationId } : {},
      filters.q
        ? {
            OR: [
              { subject: { contains: filters.q, mode: "insensitive" } },
              ...(/^\d{1,9}$/.test(filters.q.replace(/^ch-?/i, "")) ? [{ number: Number(filters.q.replace(/^ch-?/i, "")) }] : []),
            ],
          }
        : {},
    ],
  };
  const [items, total] = await Promise.all([
    client.supportTicket.findMany({
      where,
      orderBy: [{ status: "asc" }, { resolutionDueAt: "asc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        subject: true,
        category: true,
        priority: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        firstResponseDueAt: true,
        resolutionDueAt: true,
        firstRespondedAt: true,
        resolvedAt: true,
        organization: { select: { name: true, tradeName: true } },
        requester: { select: { name: true } },
        assignee: { select: { name: true } },
      },
    }),
    client.supportTicket.count({ where }),
  ]);
  return { items, total, staff };
}

export async function getTicket(actor: Actor, ticketId: string) {
  const staff = can(actor, "support:manage");
  const client = staff ? db : scopedDb(actor);
  const ticket = await client.supportTicket.findFirst({
    where: { id: ticketId },
    select: {
      id: true,
      number: true,
      subject: true,
      description: true,
      category: true,
      priority: true,
      status: true,
      createdAt: true,
      firstResponseDueAt: true,
      resolutionDueAt: true,
      firstRespondedAt: true,
      resolvedAt: true,
      closedAt: true,
      assigneeId: true,
      organization: { select: { id: true, name: true, tradeName: true } },
      requester: { select: { name: true, email: true } },
      assignee: { select: { name: true } },
      agent: { select: { displayName: true } },
    },
  });
  if (!ticket) return null;
  const messages = await client.supportMessage.findMany({
    // Notas internas nunca saem do servidor para o cliente.
    where: { ticketId, ...(staff ? {} : { internal: false }) },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      body: true,
      internal: true,
      createdAt: true,
      author: { select: { name: true, organizationId: true } },
    },
  });
  return {
    ...ticket,
    messages: messages.map((message) => ({
      ...message,
      fromTeam: message.author.organizationId === PLATFORM_ORGANIZATION_ID,
    })),
    staff,
  };
}

export async function listSupportStaff() {
  return db.user.findMany({
    where: { organizationId: PLATFORM_ORGANIZATION_ID, status: "ACTIVE", deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function countOpenTickets(actor: Actor) {
  const staff = can(actor, "support:manage");
  const client = staff ? db : scopedDb(actor);
  return client.supportTicket.count({ where: { status: { in: OPEN_STATUSES } } });
}
