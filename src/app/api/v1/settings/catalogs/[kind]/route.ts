import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { createCatalogItem } from "@/features/settings/service";
import { catalogKind } from "../kind";

/** Cria item do catálogo `leadSource` (origens) ou `segment` (segmentos). */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/settings/catalogs/[kind]">) {
  return apiHandler(
    async () => createCatalogItem(await requireApiUser(), catalogKind((await ctx.params).kind), await readJson(request)),
    { status: 201 },
  );
}
