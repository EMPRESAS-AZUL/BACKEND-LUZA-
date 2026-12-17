import { apiHandler, found, requireApiUser, routeId } from "@/core/api/route";
import { getChat } from "@/features/ai/service";

/** Conversa do usuário com a agente (configuração atual + mensagens). */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/ai/chat/[agentId]">) {
  return apiHandler(async () => found(await getChat(await requireApiUser(), routeId((await ctx.params).agentId))));
}
