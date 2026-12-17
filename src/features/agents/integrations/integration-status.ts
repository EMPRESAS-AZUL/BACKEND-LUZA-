import "server-only";
import { stat } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@/config/env";
import { VAULT_AGENTS_DIR } from "../vault-parser";
import { INTEGRATION_POINTS, type IntegrationPoint, type IntegrationStatus } from "./contracts";

export type IntegrationWithStatus = IntegrationPoint & { status: IntegrationStatus; statusDetail: string };

/** Adaptadores registrados por contrato. Vazio para o Métricas: nenhum foi implementado nem autorizado. */
const RUNTIME_ADAPTERS: Record<string, unknown> = {};

async function vaultStatus(): Promise<{ status: IntegrationStatus; statusDetail: string }> {
  const configured = getEnv().AGENTS_VAULT_PATH;
  if (!configured) return { status: "not_configured", statusDetail: "AGENTS_VAULT_PATH está vazio no .env." };
  const info = await stat(path.resolve(configured, VAULT_AGENTS_DIR)).catch(() => null);
  if (!info?.isDirectory()) {
    return { status: "not_connected", statusDetail: "A pasta configurada não existe ou não tem a pasta agentes/." };
  }
  return { status: "connected", statusDetail: "Pasta encontrada e legível neste computador." };
}

export async function listIntegrationsWithStatus(): Promise<IntegrationWithStatus[]> {
  const result: IntegrationWithStatus[] = [];
  for (const point of INTEGRATION_POINTS) {
    if (point.key === "vault") {
      result.push({ ...point, ...(await vaultStatus()) });
    } else if (RUNTIME_ADAPTERS[point.key]) {
      result.push({ ...point, status: "connected", statusDetail: "Adaptador registrado." });
    } else {
      result.push({ ...point, status: "not_connected", statusDetail: "Nenhum adaptador implementado nem credencial cadastrada." });
    }
  }
  return result;
}
