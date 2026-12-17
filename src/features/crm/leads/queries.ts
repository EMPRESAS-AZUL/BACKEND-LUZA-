import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/core/auth/types";
import { scopedDb } from "@/core/database/tenant";
import { isWithinScope, ownershipScope } from "@/core/permissions/access";
import { onlyDigits } from "@/lib/br-documents";
import { PAGE_SIZE } from "@/lib/search-params";
import { ownedWhere } from "../shared/scope";

export type LeadFilters = {
  q?: string;
  status?: Prisma.LeadWhereInput["status"];
  ownerId?: string;
  sourceId?: string;
  page: number;
};

function searchWhere(q: string | undefined): Prisma.LeadWhereInput {
  if (!q) return {};
  const code = /^ld-?(\d+)$/i.exec(q);
  if (code) return { number: Number(code[1]) };
  const digits = onlyDigits(q);
  return {
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      { companyName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      ...(digits.length >= 4 ? [{ phone: { contains: digits } }, { whatsapp: { contains: digits } }, { document: { contains: digits } }] : []),
    ],
  };
}

export async function listLeads(actor: Actor, filters: LeadFilters) {
  const db = scopedDb(actor);
  const where: Prisma.LeadWhereInput = {
    AND: [
      { deletedAt: null },
      ownedWhere(ownershipScope(actor, "leads")),
      searchWhere(filters.q),
      filters.status ? { status: filters.status } : {},
      filters.ownerId ? { ownerId: filters.ownerId } : {},
      filters.sourceId ? { sourceId: filters.sourceId } : {},
    ],
  };
  const [items, total] = await Promise.all([
    db.lead.findMany({
      where,
      orderBy: { receivedAt: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        name: true,
        companyName: true,
        email: true,
        phone: true,
        status: true,
        receivedAt: true,
        owner: { select: { name: true } },
        source: { select: { name: true } },
      },
    }),
    db.lead.count({ where }),
  ]);
  return { items, total };
}

export async function getLeadDetail(actor: Actor, id: string) {
  const db = scopedDb(actor);
  const lead = await db.lead.findFirst({
    where: { id, deletedAt: null },
    include: {
      owner: { select: { id: true, name: true } },
      source: { select: { id: true, name: true } },
      segment: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, number: true } },
      createdBy: { select: { name: true } },
      convertedBy: { select: { name: true } },
    },
  });
  if (!lead || !isWithinScope(ownershipScope(actor, "leads"), lead)) return null;
  const deals = await db.deal.findMany({
    where: { leadId: id, deletedAt: null, ...ownedWhere(ownershipScope(actor, "deals")) },
    orderBy: { createdAt: "desc" },
    select: { id: true, number: true, title: true, value: true, status: true, stage: { select: { name: true } } },
  });
  return { ...lead, deals };
}

/** Leads em aberto (não convertidos nem descartados) visíveis ao ator, para vincular oportunidades e atividades. */
export async function listOpenLeadOptions(actor: Actor) {
  const db = scopedDb(actor);
  return db.lead.findMany({
    where: { deletedAt: null, status: { in: ["NEW", "IN_CONTACT", "QUALIFIED", "UNQUALIFIED"] }, ...ownedWhere(ownershipScope(actor, "leads")) },
    orderBy: { name: "asc" },
    take: 500,
    select: { id: true, name: true, number: true, companyName: true },
  });
}
