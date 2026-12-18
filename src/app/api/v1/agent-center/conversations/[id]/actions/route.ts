import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { applyConversationAction } from "@/features/agent-center/service";

/** Corpo: `{ action: "take_over" | "return_to_agent" | "close" | "reopen" }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/agent-center/conversations/[id]/actions">) {
  return apiHandler(async () => {
    const body = (await readJson(request)) as { action?: unknown } | null;
    await applyConversationAction(await requireApiUser(), routeId((await ctx.params).id, "Conversa", true), body?.action);
    return null;
  });
}
