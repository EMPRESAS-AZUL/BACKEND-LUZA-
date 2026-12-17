import "server-only";
import { db } from "@/core/database/client";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { readAgentConfig } from "./config";

const AGENT_SELECT = {
  id: true,
  displayName: true,
  purpose: true,
  status: true,
  version: true,
  whatsappEnabled: true,
  contractedAt: true,
  updatedAt: true,
  config: true,
  baseAgent: { select: { id: true, slug: true, name: true, area: true, summary: true } },
} as const;

/** Agentes contratadas pela empresa do escopo. */
export async function listOrganizationAgents(scope: TenantScope) {
  const rows = await scopedDb(scope).organizationAgent.findMany({
    orderBy: [{ status: "asc" }, { displayName: "asc" }],
    select: AGENT_SELECT,
  });
  return rows.map((row) => ({ ...row, config: readAgentConfig(row.config) }));
}

export async function getOrganizationAgent(scope: TenantScope, id: string) {
  const client = scopedDb(scope);
  const agent = await client.organizationAgent.findFirst({ where: { id }, select: AGENT_SELECT });
  if (!agent) return null;
  const revisions = await client.organizationAgentRevision.findMany({
    where: { agentId: id },
    orderBy: { version: "desc" },
    take: 30,
    select: { id: true, version: true, kind: true, summary: true, creditsSpent: true, createdAt: true, actor: { select: { name: true } } },
  });
  return { ...agent, config: readAgentConfig(agent.config), revisions };
}

/** Catálogo (cofre) disponível para contratação: equipe Azul. */
export async function listContractableBaseAgents(organizationId: string) {
  const [agents, contracted] = await Promise.all([
    db.agent.findMany({
      where: { removedFromSourceAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, area: true },
    }),
    db.organizationAgent.findMany({ where: { organizationId }, select: { baseAgentId: true } }),
  ]);
  const taken = new Set(contracted.map((item) => item.baseAgentId));
  return agents.filter((agent) => !taken.has(agent.id));
}
