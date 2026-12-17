import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/core/auth/types";
import { scopedDb } from "@/core/database/tenant";
import { isWithinScope, ownershipScope } from "@/core/permissions/access";
import { PAGE_SIZE } from "@/lib/search-params";
import { getDefaultPipeline } from "../shared/lookups";
import { ownedWhere } from "../shared/scope";

export type DealFilters = {
  q?: string;
  status?: "OPEN" | "WON" | "LOST";
  stageId?: string;
  ownerId?: string;
  page: number;
};

function searchWhere(q: string | undefined): Prisma.DealWhereInput {
  if (!q) return {};
  const code = /^op-?(\d+)$/i.exec(q);
  if (code) return { number: Number(code[1]) };
  return {
    OR: [
      { title: { contains: q, mode: "insensitive" } },
      { productInterest: { contains: q, mode: "insensitive" } },
      { client: { name: { contains: q, mode: "insensitive" } } },
      { lead: { name: { contains: q, mode: "insensitive" } } },
    ],
  };
}

const DEAL_LIST_SELECT = {
  id: true,
  number: true,
  title: true,
  value: true,
  probability: true,
  status: true,
  expectedCloseDate: true,
  stageEnteredAt: true,
  closedAt: true,
  stage: { select: { id: true, name: true, color: true } },
  client: { select: { id: true, name: true } },
  lead: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true } },
} satisfies Prisma.DealSelect;

export async function listDeals(actor: Actor, filters: DealFilters) {
  const db = scopedDb(actor);
  const where: Prisma.DealWhereInput = {
    AND: [
      { deletedAt: null },
      ownedWhere(ownershipScope(actor, "deals")),
      searchWhere(filters.q),
      filters.status ? { status: filters.status } : {},
      filters.stageId ? { stageId: filters.stageId } : {},
      filters.ownerId ? { ownerId: filters.ownerId } : {},
    ],
  };
  const [items, total, sum] = await Promise.all([
    db.deal.findMany({
      where,
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: DEAL_LIST_SELECT,
    }),
    db.deal.count({ where }),
    db.deal.aggregate({ where, _sum: { value: true } }),
  ]);
  return { items, total, totalValue: Number(sum._sum.value ?? 0) };
}

export async function getDealDetail(actor: Actor, id: string) {
  const db = scopedDb(actor);
  const deal = await db.deal.findFirst({
    where: { id, deletedAt: null },
    include: {
      stage: { select: { id: true, name: true, kind: true, color: true } },
      pipeline: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, number: true } },
      lead: { select: { id: true, name: true, number: true } },
      owner: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      stageChanges: {
        orderBy: { changedAt: "desc" },
        select: {
          id: true,
          changedAt: true,
          fromStage: { select: { name: true } },
          toStage: { select: { name: true } },
          changedBy: { select: { name: true } },
        },
      },
    },
  });
  if (!deal || !isWithinScope(ownershipScope(actor, "deals"), deal)) return null;
  return deal;
}

/** Janela de exibição das colunas de ganho/perda no Kanban (as demais mostram tudo em aberto). */
export const CLOSED_COLUMN_DAYS = 30;

export async function getKanban(actor: Actor, filters: { ownerId?: string; q?: string }) {
  const db = scopedDb(actor);
  const pipeline = await getDefaultPipeline(db);
  if (!pipeline) return null;
  const closedSince = new Date(Date.now() - CLOSED_COLUMN_DAYS * 24 * 60 * 60 * 1000);
  const deals = await db.deal.findMany({
    where: {
      AND: [
        { pipelineId: pipeline.id, deletedAt: null, stageId: { in: pipeline.stages.map((stage) => stage.id) } },
        ownedWhere(ownershipScope(actor, "deals")),
        searchWhere(filters.q),
        filters.ownerId ? { ownerId: filters.ownerId } : {},
        { OR: [{ status: "OPEN" }, { closedAt: { gte: closedSince } }] },
      ],
    },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: DEAL_LIST_SELECT,
  });
  const columns = pipeline.stages.map((stage) => {
    const items = deals
      .filter((deal) => deal.stage.id === stage.id)
      .map((deal) => ({ ...deal, value: Number(deal.value) }));
    return { ...stage, deals: items, total: items.reduce((sum, deal) => sum + deal.value, 0) };
  });
  return { id: pipeline.id, name: pipeline.name, columns };
}

/** Oportunidades em andamento visíveis ao ator (para vincular atividades). */
export async function listOpenDealOptions(actor: Actor) {
  const db = scopedDb(actor);
  return db.deal.findMany({
    where: { deletedAt: null, status: "OPEN", ...ownedWhere(ownershipScope(actor, "deals")) },
    orderBy: { title: "asc" },
    take: 500,
    select: { id: true, title: true, number: true },
  });
}
