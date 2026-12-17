import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/core/auth/types";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { ownershipScope } from "@/core/permissions/access";
import { onlyDigits } from "@/lib/br-documents";
import { PAGE_SIZE } from "@/lib/search-params";
import { ownedWhere } from "../shared/scope";

export type ClientFilters = {
  q?: string;
  type?: "INDIVIDUAL" | "COMPANY";
  status?: "ACTIVE" | "INACTIVE";
  segmentId?: string;
  page: number;
};

function searchWhere(q: string | undefined): Prisma.ClientWhereInput {
  if (!q) return {};
  const code = /^cl-?(\d+)$/i.exec(q);
  if (code) return { number: Number(code[1]) };
  const digits = onlyDigits(q);
  return {
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      { tradeName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      ...(digits.length >= 4 ? [{ document: { contains: digits } }, { phone: { contains: digits } }] : []),
    ],
  };
}

export async function listClients(scope: TenantScope, filters: ClientFilters) {
  const db = scopedDb(scope);
  const where: Prisma.ClientWhereInput = {
    AND: [
      { deletedAt: null },
      searchWhere(filters.q),
      filters.type ? { type: filters.type } : {},
      filters.status ? { status: filters.status } : {},
      filters.segmentId ? { segmentId: filters.segmentId } : {},
    ],
  };
  const [items, total] = await Promise.all([
    db.client.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        type: true,
        name: true,
        tradeName: true,
        document: true,
        email: true,
        phone: true,
        status: true,
        segment: { select: { name: true } },
        owner: { select: { name: true } },
      },
    }),
    db.client.count({ where }),
  ]);
  return { items, total };
}

export async function getClientDetail(actor: Actor, id: string) {
  const db = scopedDb(actor);
  const client = await db.client.findFirst({
    where: { id, deletedAt: null },
    include: {
      owner: { select: { id: true, name: true } },
      source: { select: { id: true, name: true } },
      segment: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      contacts: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
      addresses: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
    },
  });
  if (!client) return null;
  const [deals, originLeads] = await Promise.all([
    db.deal.findMany({
      where: { clientId: id, deletedAt: null, ...ownedWhere(ownershipScope(actor, "deals")) },
      orderBy: { createdAt: "desc" },
      select: { id: true, number: true, title: true, value: true, status: true, stage: { select: { name: true } } },
    }),
    db.lead.findMany({
      where: { clientId: id, deletedAt: null, ...ownedWhere(ownershipScope(actor, "leads")) },
      select: { id: true, number: true, name: true, convertedAt: true },
    }),
  ]);
  return { ...client, deals, originLeads };
}

/** Clientes ativos para seleção em formulários (conversão de lead, nova oportunidade). */
export async function listClientOptions(scope: TenantScope) {
  return scopedDb(scope).client.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    take: 1000,
    select: { id: true, name: true, number: true },
  });
}
