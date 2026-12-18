import { getEnv } from "@/config/env";
import { apiHandler, queryOf, requireApiPermission } from "@/core/api/route";
import { AGENT_COMPANY_VALUES, AGENT_STATUS_VALUES } from "@/features/agents/values";
import { listAgents, listRecentSyncs } from "@/features/agents/queries";
import { enumParam, stringParam } from "@/lib/search-params";

/** Catálogo de agentes-base, a última sincronização e se o cofre está configurado. Filtros: `q`, `status`, `company`, `showRemoved=1`. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    await requireApiPermission("agents:read");
    const query = queryOf(request);
    const [agents, syncs] = await Promise.all([
      listAgents({
        q: stringParam(query, "q"),
        status: enumParam(query, "status", AGENT_STATUS_VALUES),
        company: enumParam(query, "company", AGENT_COMPANY_VALUES),
        showRemoved: stringParam(query, "showRemoved") === "1",
      }),
      listRecentSyncs(1),
    ]);
    return { agents, lastSync: syncs[0] ?? null, vaultConfigured: Boolean(getEnv().AGENTS_VAULT_PATH) };
  });
}
