import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { applyChatEdit } from "@/features/ai/service";

/** Aplica uma edição de configuração sugerida no chat (cobra créditos conforme a regra vigente). */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/ai/chat/[agentId]/edits">) {
  return apiHandler(async () => applyChatEdit(await requireApiUser(), routeId((await ctx.params).agentId), await readJson(request)));
}
