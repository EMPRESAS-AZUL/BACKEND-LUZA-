import "server-only";
import { execFile } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { errors } from "@/core/errors/app-error";
import {
  VAULT_AGENTS_DIR,
  VAULT_MAP_PATH,
  VAULT_README_PATH,
  buildAgentCatalog,
  listFichaPaths,
  type VaultAgentRecord,
} from "./vault-parser";

const execFileAsync = promisify(execFile);

export type VaultSnapshot = { agents: VaultAgentRecord[]; commit: string | null };

/** Resolve um caminho relativo garantindo que ele fique dentro de `agentes/` do cofre. */
function resolveInsideAgents(root: string, relative: string): string {
  const agentsDir = path.resolve(root, VAULT_AGENTS_DIR);
  const absolute = path.resolve(root, relative);
  if (absolute !== agentsDir && !absolute.startsWith(`${agentsDir}${path.sep}`)) {
    throw errors.businessRule(`Caminho fora da pasta de agentes do cofre: ${relative}`);
  }
  return absolute;
}

async function readOptional(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch {
    return undefined;
  }
}

/** Commit atual do cofre, quando ele é um repositório Git (sem rede: só lê o repositório local). */
async function readCommit(root: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("git", ["-C", root, "rev-parse", "HEAD"], { timeout: 5_000, windowsHide: true });
    const commit = stdout.trim();
    return /^[0-9a-f]{7,64}$/.test(commit) ? commit : null;
  } catch {
    return null;
  }
}

/**
 * Lê o cofre em modo somente leitura: README, mapa oficial e as fichas citadas.
 * Nenhum arquivo é criado ou alterado.
 */
export async function readAgentsVault(vaultPath: string): Promise<VaultSnapshot> {
  const root = path.resolve(vaultPath);
  const info = await stat(root).catch(() => null);
  if (!info?.isDirectory()) {
    throw errors.businessRule("A pasta do cofre não foi encontrada. Confira AGENTS_VAULT_PATH no arquivo .env.");
  }

  const readme = await readOptional(resolveInsideAgents(root, VAULT_README_PATH));
  const map = await readOptional(resolveInsideAgents(root, VAULT_MAP_PATH));
  if (readme === undefined && map === undefined) {
    throw errors.businessRule(`O cofre não tem ${VAULT_README_PATH} nem ${VAULT_MAP_PATH}.`);
  }

  const fichas: Record<string, string> = {};
  for (const relative of listFichaPaths(readme ?? "")) {
    const content = await readOptional(resolveInsideAgents(root, relative));
    if (content !== undefined) fichas[relative] = content;
  }

  const agents = buildAgentCatalog({ readme: readme ?? "", map: map ?? "", fichas });
  return { agents, commit: await readCommit(root) };
}
