import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { sendHumanMessage } from "@/features/agent-center/service";

/** Mensagem de um humano da empresa (conversa assumida). Corpo: `{ body }`. Fica pendente até o runtime enviar. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/agent-center/conversations/[id]/messages">) {
  return apiHandler(
    async () => sendHumanMessage(await requireApiUser(), routeId((await ctx.params).id, "Conversa", true), await readJson(request)),
    { status: 201 },
  );
}
