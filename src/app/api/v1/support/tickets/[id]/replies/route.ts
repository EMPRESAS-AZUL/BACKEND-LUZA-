import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { replyToTicket } from "@/features/support/service";

export async function POST(request: Request, ctx: RouteContext<"/api/v1/support/tickets/[id]/replies">) {
  return apiHandler(
    async () => {
      await replyToTicket(await requireApiUser(), routeId((await ctx.params).id), await readJson(request));
      return null;
    },
    { status: 201 },
  );
}
