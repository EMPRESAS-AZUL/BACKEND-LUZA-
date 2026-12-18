import { apiHandler, queryOf, requireApiUser } from "@/core/api/route";
import { CONVERSATION_FILTERS, listAgentConversations } from "@/features/agent-center/queries";
import { enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

/**
 * Conversas das agentes. Filtros: filter (`abertas` (padrão), `aguardando`, `humano`,
 * `encerradas`, `todas`), agentId, q (nome ou telefone do contato), page.
 */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const params = queryOf(request);
    return listAgentConversations(user, {
      filter: enumParam(params, "filter", CONVERSATION_FILTERS) ?? "abertas",
      agentId: uuidParam(params, "agentId"),
      q: stringParam(params, "q", 80),
      page: pageParam(params, "page"),
    });
  });
}
