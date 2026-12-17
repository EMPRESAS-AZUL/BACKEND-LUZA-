import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/core/auth/types";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { isWithinScope, ownershipScope } from "@/core/permissions/access";
import { PAGE_SIZE } from "@/lib/search-params";
import { ownedWhere } from "../shared/scope";

export const ACTIVITY_VIEWS = ["pendentes", "atrasadas", "hoje", "concluidas", "todas"] as const;
export type ActivityView = (typeof ACTIVITY_VIEWS)[number];

/** Início e fim do dia corrente no fuso de Brasília (UTC−03:00). */
function todayRangeBrt(now = new Date()) {
  const offsetMs = 3 * 60 * 60 * 1000;
  const local = new Date(now.getTime() - offsetMs);
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + offsetMs);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

function viewWhere(view: ActivityView): Prisma.ActivityWhereInput {
  const now = new Date();
  switch (view) {
    case "pendentes":
      return { status: "PENDING" };
    case "atrasadas":
      return { status: "PENDING", dueAt: { lt: now } };
    case "hoje": {
      const { start, end } = todayRangeBrt(now);
      return { status: "PENDING", dueAt: { gte: start, lt: end } };
    }
    case "concluidas":
      return { status: { in: ["DONE", "CANCELED"] } };
    default:
      return {};
  }
}

export const ACTIVITY_SELECT = {
  id: true,
  type: true,
  subject: true,
  description: true,
  dueAt: true,
  status: true,
  completedAt: true,
  ownerId: true,
  createdById: true,
  owner: { select: { id: true, name: true } },
  lead: { select: { id: true, name: true } },
  client: { select: { id: true, name: true } },
  deal: { select: { id: true, title: true } },
} satisfies Prisma.ActivitySelect;

/** Marca atividades pendentes vencidas no instante da consulta (evita relógio no render). */
function withOverdue<T extends { status: string; dueAt: Date | null }>(items: T[], now = new Date()) {
  return items.map((item) => ({ ...item, overdue: item.status === "PENDING" && item.dueAt !== null && item.dueAt < now }));
}

export async function listActivities(
  actor: Actor,
  filters: { view: ActivityView; type?: Prisma.ActivityWhereInput["type"]; ownerId?: string; q?: string; page: number },
) {
  const db = scopedDb(actor);
  const where: Prisma.ActivityWhereInput = {
    AND: [
      ownedWhere(ownershipScope(actor, "activities")),
      viewWhere(filters.view),
      filters.type ? { type: filters.type } : {},
      filters.ownerId ? { ownerId: filters.ownerId } : {},
      filters.q ? { subject: { contains: filters.q, mode: "insensitive" } } : {},
    ],
  };
  const orderBy: Prisma.ActivityOrderByWithRelationInput[] =
    filters.view === "concluidas" ? [{ completedAt: "desc" }, { updatedAt: "desc" }] : [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }];
  const [items, total] = await Promise.all([
    db.activity.findMany({ where, orderBy, skip: (filters.page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: ACTIVITY_SELECT }),
    db.activity.count({ where }),
  ]);
  return { items: withOverdue(items), total };
}

export async function getActivity(actor: Actor, id: string) {
  const db = scopedDb(actor);
  const activity = await db.activity.findUnique({ where: { id }, select: ACTIVITY_SELECT });
  if (!activity || !isWithinScope(ownershipScope(actor, "activities"), activity)) return null;
  return withOverdue([activity])[0] ?? null;
}

type Target = { leadId?: string; clientId?: string; dealId?: string };

/** Atividades de um registro (lead, cliente ou oportunidade), dentro do escopo do ator. */
export async function listActivitiesFor(actor: Actor, target: Target) {
  const db = scopedDb(actor);
  const items = await db.activity.findMany({
    where: { ...target, ...ownedWhere(ownershipScope(actor, "activities")) },
    orderBy: [{ status: "asc" }, { dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 100,
    select: ACTIVITY_SELECT,
  });
  return withOverdue(items);
}

export async function listNotesFor(scope: TenantScope, target: Target) {
  return scopedDb(scope).note.findMany({
    where: target,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, body: true, createdAt: true, authorId: true, author: { select: { name: true } } },
  });
}

export type ActivityItem = Awaited<ReturnType<typeof listActivitiesFor>>[number];
export type NoteItem = Awaited<ReturnType<typeof listNotesFor>>[number];
