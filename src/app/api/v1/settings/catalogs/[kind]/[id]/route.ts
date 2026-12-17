import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { deleteCatalogItem, updateCatalogItem } from "@/features/settings/service";
import { catalogKind } from "../../kind";

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/settings/catalogs/[kind]/[id]">) {
  return apiHandler(async () => {
    const { kind, id } = await ctx.params;
    await updateCatalogItem(await requireApiUser(), catalogKind(kind), routeId(id, "Item"), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/settings/catalogs/[kind]/[id]">) {
  return apiHandler(async () => {
    const { kind, id } = await ctx.params;
    await deleteCatalogItem(await requireApiUser(), catalogKind(kind), routeId(id, "Item"));
    return null;
  });
}
