import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setCustomerOrganizationStatus } from "@/features/organizations/service";

const bodySchema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) });

/** Suspende (encerra as sessões da empresa) ou reativa. Corpo: `{ status }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]/status">) {
  return apiHandler(async () => {
    const { status } = bodySchema.parse(await readJson(request));
    await setCustomerOrganizationStatus(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true), status);
    return null;
  });
}
