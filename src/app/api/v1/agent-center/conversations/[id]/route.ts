import { apiHandler, found, requireApiUser, routeId } from "@/core/api/route";
import { getAgentConversation } from "@/features/agent-center/queries";

/** Conversa com mensagens e eventos. Abrir a conversa zera as não lidas. */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/agent-center/conversations/[id]">) {
  return apiHandler(async () => {
    const id = routeId((await ctx.params).id, "Conversa", true);
    return found(await getAgentConversation(await requireApiUser(), id), "Conversa", true);
  });
}
