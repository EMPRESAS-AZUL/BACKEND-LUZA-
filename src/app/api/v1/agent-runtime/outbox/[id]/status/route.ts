import { apiHandler, readJson, routeId } from "@/core/api/route";
import { updateRuntimeOutboxStatus } from "@/features/agent-center/runtime";
import { requireRuntimeKey } from "@/features/agent-center/runtime-keys";

/** Resultado do envio de uma mensagem da outbox. Corpo: `{ status: "SENT" | "DELIVERED" | "READ" | "FAILED", externalId? }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/agent-runtime/outbox/[id]/status">) {
  return apiHandler(async () => {
    const scope = await requireRuntimeKey();
    await updateRuntimeOutboxStatus(scope, routeId((await ctx.params).id, "Mensagem", true), await readJson(request));
    return null;
  });
}
