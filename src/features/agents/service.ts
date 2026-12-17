import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { diffChanges, recordAudit, sanitizeForAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { getEnv } from "@/config/env";
import { db } from "@/core/database/client";
import { errors, isAppError } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { parseDateOnly } from "@/lib/format";
import { VaultFormatError, type VaultAgentRecord } from "./vault-parser";
import { readAgentsVault, type VaultSnapshot } from "./vault-source";

/**
 * Sincronização do catálogo de agentes com o cofre de conhecimento.
 *
 * - O cofre é lido em modo somente leitura; a LuzIA nunca escreve nele.
 * - Idempotente: sem mudança no cofre, nenhuma versão nova é criada.
 * - Cada mudança vira uma versão (`agent_revisions`) com a diferença de campos.
 * - Agentes que saem do cofre não são apagadas: ficam marcadas como "fora do cofre".
 */

export type AgentSyncResult = {
  syncId: string;
  commit: string | null;
  created: number;
  updated: number;
  unchanged: number;
  removed: number;
};

/** `"system"` = execução pelo terminal (`npm run agents:import`), sem usuário logado. */
export type SyncActor = Actor | "system";

type TrackedFields = {
  name: string;
  area: string;
  company: VaultAgentRecord["company"];
  headerLine: string | null;
  whereActs: string | null;
  summary: string | null;
  humanOwner: string | null;
  status: VaultAgentRecord["status"];
  statusNote: string | null;
  activeRules: number | null;
  handoffs: string[];
  sourcePath: string | null;
  sourceUpdatedAt: string | null;
};

const TRACKED_KEYS = [
  "name",
  "area",
  "company",
  "headerLine",
  "whereActs",
  "summary",
  "humanOwner",
  "status",
  "statusNote",
  "activeRules",
  "handoffs",
  "sourcePath",
  "sourceUpdatedAt",
] as const satisfies readonly (keyof TrackedFields)[];

function trackedFields(record: VaultAgentRecord): TrackedFields {
  const fields = {} as Record<string, unknown>;
  for (const key of TRACKED_KEYS) fields[key] = record[key];
  return fields as TrackedFields;
}

export function agentContentHash(fields: TrackedFields): string {
  const ordered = TRACKED_KEYS.map((key) => [key, fields[key]]);
  return createHash("sha256").update(JSON.stringify(ordered)).digest("hex");
}

function storedFields(agent: {
  name: string;
  area: string;
  company: TrackedFields["company"];
  headerLine: string | null;
  whereActs: string | null;
  summary: string | null;
  humanOwner: string | null;
  status: TrackedFields["status"];
  statusNote: string | null;
  activeRules: number | null;
  handoffs: string[];
  sourcePath: string | null;
  sourceUpdatedAt: Date | null;
}): TrackedFields {
  return {
    name: agent.name,
    area: agent.area,
    company: agent.company,
    headerLine: agent.headerLine,
    whereActs: agent.whereActs,
    summary: agent.summary,
    humanOwner: agent.humanOwner,
    status: agent.status,
    statusNote: agent.statusNote,
    activeRules: agent.activeRules,
    handoffs: agent.handoffs,
    sourcePath: agent.sourcePath,
    sourceUpdatedAt: agent.sourceUpdatedAt ? agent.sourceUpdatedAt.toISOString().slice(0, 10) : null,
  };
}

function toColumns(fields: TrackedFields) {
  return { ...fields, sourceUpdatedAt: fields.sourceUpdatedAt ? parseDateOnly(fields.sourceUpdatedAt) : null };
}

function resolveVaultPath(explicit?: string): string {
  const configured = explicit ?? getEnv().AGENTS_VAULT_PATH;
  if (!configured) {
    throw errors.businessRule(
      "O cofre de agentes não está configurado. Defina AGENTS_VAULT_PATH no arquivo .env com a pasta do cerebro-obsidian.",
    );
  }
  return configured;
}

export async function syncAgentsFromVault(
  actor: SyncActor,
  options: { vaultPath?: string; readVault?: (path: string) => Promise<VaultSnapshot> } = {},
): Promise<AgentSyncResult> {
  const userActor = actor === "system" ? null : actor;
  if (userActor) assertCan(userActor, "agents:sync");
  const vaultPath = resolveVaultPath(options.vaultPath);

  const sync = await db.agentSync.create({ data: { actorId: userActor?.id ?? null }, select: { id: true } });

  let snapshot: VaultSnapshot;
  try {
    snapshot = await (options.readVault ?? readAgentsVault)(vaultPath);
  } catch (error) {
    const message =
      isAppError(error) || error instanceof VaultFormatError ? error.message : "Não foi possível ler o cofre de agentes.";
    await db.agentSync.update({
      where: { id: sync.id },
      data: { status: "FAILED", error: message.slice(0, 500), finishedAt: new Date() },
    });
    await recordAudit(db, userActor, {
      action: "agents.sync_failed",
      entityType: "agent_sync",
      entityId: sync.id,
      summary: `Falha ao sincronizar agentes: ${message}`,
    });
    throw errors.businessRule(message);
  }

  const result = await db.$transaction(async (tx) => {
    const counts = { created: 0, updated: 0, unchanged: 0, removed: 0 };
    const seen = new Set<string>();

    for (const record of snapshot.agents) {
      seen.add(record.slug);
      const fields = trackedFields(record);
      const contentHash = agentContentHash(fields);
      const existing = await tx.agent.findUnique({ where: { slug: record.slug } });

      if (!existing) {
        const agent = await tx.agent.create({
          data: { slug: record.slug, ...toColumns(fields), contentHash, version: 1, lastSyncId: sync.id },
          select: { id: true },
        });
        await tx.agentRevision.create({
          data: { agentId: agent.id, version: 1, syncId: sync.id, snapshot: sanitizeForAudit(fields) as Prisma.InputJsonValue },
        });
        counts.created += 1;
        continue;
      }

      const returned = existing.removedFromSourceAt !== null;
      if (existing.contentHash === contentHash && !returned) {
        await tx.agent.update({ where: { id: existing.id }, data: { lastSyncId: sync.id } });
        counts.unchanged += 1;
        continue;
      }

      const before = storedFields(existing);
      const changes = diffChanges(
        { ...before, removedFromSourceAt: existing.removedFromSourceAt },
        { ...fields, removedFromSourceAt: null },
      );
      const version = existing.version + 1;
      await tx.agent.update({
        where: { id: existing.id },
        data: { ...toColumns(fields), contentHash, version, lastSyncId: sync.id, removedFromSourceAt: null },
      });
      await tx.agentRevision.create({
        data: {
          agentId: existing.id,
          version,
          syncId: sync.id,
          snapshot: sanitizeForAudit(fields) as Prisma.InputJsonValue,
          changes: changes ? (sanitizeForAudit(changes) as Prisma.InputJsonValue) : undefined,
        },
      });
      counts.updated += 1;
    }

    const missing = await tx.agent.findMany({
      where: { slug: { notIn: [...seen] }, removedFromSourceAt: null },
      select: { id: true },
    });
    if (missing.length > 0) {
      await tx.agent.updateMany({ where: { id: { in: missing.map((agent) => agent.id) } }, data: { removedFromSourceAt: new Date() } });
      counts.removed = missing.length;
    }

    await tx.agentSync.update({
      where: { id: sync.id },
      data: { status: "SUCCEEDED", sourceCommit: snapshot.commit, finishedAt: new Date(), ...counts },
    });
    await recordAudit(tx, userActor, {
      action: "agents.synced",
      entityType: "agent_sync",
      entityId: sync.id,
      summary: `Catálogo de agentes sincronizado com o cofre (${counts.created} novas, ${counts.updated} alteradas, ${counts.removed} fora do cofre)`,
      metadata: { ...counts, commit: snapshot.commit, origin: actor === "system" ? "terminal" : "interface" },
    });
    return counts;
  });

  return { syncId: sync.id, commit: snapshot.commit, ...result };
}
