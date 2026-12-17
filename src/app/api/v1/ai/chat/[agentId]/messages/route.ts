import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { sendChatMessage } from "@/features/ai/service";

/** Envia uma mensagem à agente. Corpo: `{ text }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/ai/chat/[agentId]/messages">) {
  return apiHandler(async () => {
    const body = (await readJson(request)) as { text?: unknown } | null;
    return sendChatMessage(await requireApiUser(), routeId((await ctx.params).agentId), body?.text);
  });
}
