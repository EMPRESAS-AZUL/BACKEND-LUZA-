import { apiHandler, requireApiUser, routeId } from "@/core/api/route";
import { deleteNote } from "@/features/crm/activities/service";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/crm/notes/[id]">) {
  return apiHandler(async () => {
    await deleteNote(await requireApiUser(), routeId((await ctx.params).id));
    return null;
  });
}
