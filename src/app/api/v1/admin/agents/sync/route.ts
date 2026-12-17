import { apiHandler, requireApiUser } from "@/core/api/route";
import { syncAgentsFromVault } from "@/features/agents/service";

/** Sincroniza o catálogo com o cofre de agentes (AGENTS_VAULT_PATH). */
export async function POST() {
  return apiHandler(async () => syncAgentsFromVault(await requireApiUser()));
}
