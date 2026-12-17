import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { deleteKnowledgeEntry, saveKnowledgeEntry } from "@/features/knowledge/service";

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/knowledge/[id]">) {
  return apiHandler(async () => saveKnowledgeEntry(await requireApiUser(), routeId((await ctx.params).id), await readJson(request)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/knowledge/[id]">) {
  return apiHandler(async () => {
    await deleteKnowledgeEntry(await requireApiUser(), routeId((await ctx.params).id));
    return null;
  });
}
