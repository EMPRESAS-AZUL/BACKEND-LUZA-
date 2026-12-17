import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/core/database/client";
import { AppError } from "@/core/errors/app-error";
import { syncAgentsFromVault } from "@/features/agents/service";
import type { VaultAgentRecord } from "@/features/agents/vault-parser";
import type { VaultSnapshot } from "@/features/agents/vault-source";
import { createTestUser, type TestUser } from "./helpers";

function agent(overrides: Partial<VaultAgentRecord> & { slug: string; name: string }): VaultAgentRecord {
  return {
    area: "Setor de teste",
    company: "AZUL360",
    headerLine: null,
    whereActs: null,
    summary: null,
    humanOwner: null,
    status: "ACTIVE",
    statusNote: "Ativa",
    activeRules: 3,
    handoffs: [],
    sourcePath: null,
    sourceUpdatedAt: null,
    ...overrides,
  };
}

/** Cofre em memória: os testes não dependem do clone local do cerebro-obsidian. */
function vault(agents: VaultAgentRecord[], commit = "a".repeat(40)) {
  return { vaultPath: "cofre-de-teste", readVault: async (): Promise<VaultSnapshot> => ({ agents, commit }) };
}

let admin: TestUser;
let technical: TestUser;
let seller: TestUser;

beforeAll(async () => {
  admin = await createTestUser("admin");
  technical = await createTestUser("technical");
  seller = await createTestUser("sales");
});

describe("catálogo de agentes", () => {
  it("exige agents:sync e não cria nada sem permissão", async () => {
    const before = await db.agentSync.count();
    await expect(syncAgentsFromVault(seller, vault([agent({ slug: "x", name: "X" })]))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.agentSync.count()).toBe(before);
  });

  it("importa, é idempotente, versiona mudanças e marca quem sai do cofre", async () => {
    const tati = agent({ slug: "tati-ti", name: "Tati", area: "T.I", handoffs: ["Sistema, acesso"] });
    const karen = agent({ slug: "karen-juridico", name: "Karen", area: "Jurídico", activeRules: 27 });

    const first = await syncAgentsFromVault(technical, vault([tati, karen]));
    expect(first).toMatchObject({ created: 2, updated: 0, unchanged: 0, removed: 0 });
    const created = await db.agent.findUniqueOrThrow({ where: { slug: "tati-ti" }, include: { revisions: true } });
    expect(created).toMatchObject({ version: 1, handoffs: ["Sistema, acesso"], removedFromSourceAt: null });
    expect(created.revisions).toHaveLength(1);

    // Mesmo conteúdo: nenhuma versão nova.
    const second = await syncAgentsFromVault(admin, vault([tati, karen]));
    expect(second).toMatchObject({ created: 0, updated: 0, unchanged: 2 });
    expect(await db.agentRevision.count({ where: { agentId: created.id } })).toBe(1);

    // Mudança no cofre: versão 2 com a diferença; Karen some do cofre.
    const third = await syncAgentsFromVault(admin, vault([{ ...tati, activeRules: 56, status: "SETUP_PENDING" }], "b".repeat(40)));
    expect(third).toMatchObject({ updated: 1, removed: 1, commit: "b".repeat(40) });
    const updated = await db.agent.findUniqueOrThrow({ where: { slug: "tati-ti" } });
    expect(updated).toMatchObject({ version: 2, activeRules: 56, status: "SETUP_PENDING" });
    const revision = await db.agentRevision.findUniqueOrThrow({ where: { agentId_version: { agentId: updated.id, version: 2 } } });
    expect(revision.changes).toMatchObject({ activeRules: { from: 3, to: 56 }, status: { from: "ACTIVE", to: "SETUP_PENDING" } });
    const removed = await db.agent.findUniqueOrThrow({ where: { slug: "karen-juridico" } });
    expect(removed.removedFromSourceAt).not.toBeNull();

    // Karen volta: nova versão e a marca é limpa (nada é apagado).
    const fourth = await syncAgentsFromVault(admin, vault([{ ...tati, activeRules: 56, status: "SETUP_PENDING" }, karen]));
    expect(fourth).toMatchObject({ updated: 1, unchanged: 1, removed: 0 });
    const back = await db.agent.findUniqueOrThrow({ where: { slug: "karen-juridico" } });
    expect(back).toMatchObject({ version: 2, removedFromSourceAt: null });

    const audits = await db.auditLog.count({ where: { action: "agents.synced" } });
    expect(audits).toBeGreaterThanOrEqual(4);
  });

  it("registra a falha de leitura sem alterar o catálogo", async () => {
    const agentsBefore = await db.agent.count();
    const failing = {
      vaultPath: "cofre-de-teste",
      readVault: async (): Promise<VaultSnapshot> => {
        throw new AppError("BUSINESS_RULE", "A pasta do cofre não foi encontrada.");
      },
    };
    await expect(syncAgentsFromVault(admin, failing)).rejects.toMatchObject({ code: "BUSINESS_RULE" });
    const last = await db.agentSync.findFirstOrThrow({ orderBy: { startedAt: "desc" } });
    expect(last).toMatchObject({ status: "FAILED", error: "A pasta do cofre não foi encontrada." });
    expect(await db.agent.count()).toBe(agentsBefore);
    expect(await db.auditLog.count({ where: { action: "agents.sync_failed", entityId: last.id } })).toBe(1);
  });

  it("sem cofre configurado, explica o que falta", async () => {
    const previous = process.env.AGENTS_VAULT_PATH;
    delete process.env.AGENTS_VAULT_PATH;
    const { resetEnvCache } = await import("@/config/env");
    resetEnvCache();
    try {
      await expect(syncAgentsFromVault(admin)).rejects.toMatchObject({ code: "BUSINESS_RULE" });
    } finally {
      if (previous !== undefined) process.env.AGENTS_VAULT_PATH = previous;
      resetEnvCache();
    }
  });
});
