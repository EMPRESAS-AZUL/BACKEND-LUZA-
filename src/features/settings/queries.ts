import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/core/database/client";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { PAGE_SIZE } from "@/lib/search-params";
import { COMPANY_PROFILE_SETTING_KEY, readCompanyProfile } from "./company-profile";

export async function getCompanyProfile() {
  const [profile, setting] = await Promise.all([
    readCompanyProfile(db),
    db.systemSetting.findUnique({
      where: { key: COMPANY_PROFILE_SETTING_KEY },
      select: { updatedAt: true, updatedBy: { select: { name: true } } },
    }),
  ]);
  return { profile, updatedAt: setting?.updatedAt ?? null, updatedBy: setting?.updatedBy?.name ?? null };
}

export async function listLeadSources(scope: TenantScope) {
  const items = await scopedDb(scope).leadSource.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true, description: true, active: true, _count: { select: { leads: true, clients: true } } },
  });
  return items.map(({ _count, ...item }) => ({ ...item, usage: _count.leads + _count.clients }));
}

export async function listSegments(scope: TenantScope) {
  const items = await scopedDb(scope).segment.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true, description: true, active: true, _count: { select: { leads: true, clients: true } } },
  });
  return items.map(({ _count, ...item }) => ({ ...item, usage: _count.leads + _count.clients }));
}

/** Pipeline padrão com todas as etapas (ativas e inativas) e a contagem de oportunidades em cada uma. */
export async function getDefaultPipelineForSettings(scope: TenantScope) {
  const pipeline = await scopedDb(scope).pipeline.findFirst({
    where: { isDefault: true },
    select: {
      id: true,
      name: true,
      description: true,
      stages: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          name: true,
          kind: true,
          probability: true,
          color: true,
          active: true,
          _count: { select: { deals: { where: { deletedAt: null } } } },
        },
      },
    },
  });
  if (!pipeline) return null;
  return {
    ...pipeline,
    stages: pipeline.stages.map(({ _count, ...stage }) => ({ ...stage, dealCount: _count.deals })),
  };
}

export type AuditFilters = {
  entityType?: string;
  actorId?: string;
  action?: string;
  /** Limita aos últimos N dias. */
  sinceDays?: number;
  page: number;
};

export async function listAuditLogs(filters: AuditFilters) {
  const where: Prisma.AuditLogWhereInput = {
    ...(filters.entityType ? { entityType: filters.entityType } : {}),
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.action ? { action: { contains: filters.action, mode: "insensitive" } } : {}),
    ...(filters.sinceDays ? { createdAt: { gte: new Date(Date.now() - filters.sinceDays * 24 * 60 * 60 * 1000) } } : {}),
  };
  const [items, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        summary: true,
        changes: true,
        metadata: true,
        ipAddress: true,
        createdAt: true,
        actor: { select: { id: true, name: true } },
      },
    }),
    db.auditLog.count({ where }),
  ]);
  return { items: items.map((item) => ({ ...item, id: item.id.toString() })), total };
}

/** Tipos de entidade já presentes na trilha (para o filtro). */
export async function listAuditEntityTypes(): Promise<string[]> {
  const rows = await db.auditLog.findMany({ distinct: ["entityType"], select: { entityType: true }, orderBy: { entityType: "asc" } });
  return rows.map((row) => row.entityType);
}

export async function listAuditActors() {
  return db.user.findMany({ where: { auditLogs: { some: {} } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}
