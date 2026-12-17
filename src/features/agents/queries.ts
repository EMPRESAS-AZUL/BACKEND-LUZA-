import "server-only";
import { db } from "@/core/database/client";
import type { AgentCompany, AgentStatus } from "@/generated/prisma/enums";

export type AgentListFilters = { q?: string; status?: AgentStatus; company?: AgentCompany; showRemoved?: boolean };

export async function listAgents(filters: AgentListFilters = {}) {
  return db.agent.findMany({
    where: {
      ...(filters.showRemoved ? {} : { removedFromSourceAt: null }),
      ...(filters.status ? { status: filters.status } : {}),
      // "Ambas" aparece no filtro de cada empresa.
      ...(filters.company ? { company: { in: filters.company === "BOTH" ? ["BOTH"] : [filters.company, "BOTH"] } } : {}),
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: "insensitive" as const } },
              { area: { contains: filters.q, mode: "insensitive" as const } },
              { summary: { contains: filters.q, mode: "insensitive" as const } },
              { humanOwner: { contains: filters.q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    // Ordem por criação = ordem do mapa oficial na primeira importação.
    orderBy: [{ removedFromSourceAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      area: true,
      company: true,
      humanOwner: true,
      status: true,
      statusNote: true,
      activeRules: true,
      version: true,
      removedFromSourceAt: true,
    },
  });
}

export async function getAgentBySlug(slug: string) {
  return db.agent.findUnique({
    where: { slug },
    include: {
      lastSync: { select: { id: true, finishedAt: true, sourceCommit: true } },
      revisions: {
        orderBy: { version: "desc" },
        take: 20,
        select: { id: true, version: true, changes: true, createdAt: true, sync: { select: { sourceCommit: true } } },
      },
    },
  });
}

export async function listRecentSyncs(take = 5) {
  return db.agentSync.findMany({
    orderBy: { startedAt: "desc" },
    take,
    select: {
      id: true,
      status: true,
      sourceCommit: true,
      created: true,
      updated: true,
      unchanged: true,
      removed: true,
      error: true,
      startedAt: true,
      finishedAt: true,
      actor: { select: { name: true } },
    },
  });
}

export async function countAgentsInSource() {
  return db.agent.count({ where: { removedFromSourceAt: null } });
}
