import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setOwnTicketOpen } from "@/features/support/service";

const bodySchema = z.object({ open: z.boolean() });

/** Cliente encerra ou reabre o próprio chamado. Corpo: `{ open }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/support/tickets/[id]/open">) {
  return apiHandler(async () => {
    const { open } = bodySchema.parse(await readJson(request));
    await setOwnTicketOpen(await requireApiUser(), routeId((await ctx.params).id), open);
    return null;
  });
}
