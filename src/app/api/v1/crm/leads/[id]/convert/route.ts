import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { convertLead } from "@/features/crm/leads/service";

/** Converte o lead em cliente (novo ou existente) e, opcionalmente, abre uma oportunidade. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/crm/leads/[id]/convert">) {
  return apiHandler(async () => convertLead(await requireApiUser(), routeId((await ctx.params).id, "Lead"), await readJson(request)));
}
