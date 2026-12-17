import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { getRoleDetail } from "@/features/team/queries";
import { deleteRole, updateRole } from "@/features/team/service";

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/team/roles/[id]">) {
  return apiHandler(async () => {
    await requireApiPermission("roles:read");
    return found(await getRoleDetail(routeId((await ctx.params).id, "Função", true)), "Função", true);
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/team/roles/[id]">) {
  return apiHandler(async () => {
    await updateRole(await requireApiUser(), routeId((await ctx.params).id, "Função", true), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/team/roles/[id]">) {
  return apiHandler(async () => {
    await deleteRole(await requireApiUser(), routeId((await ctx.params).id, "Função", true));
    return null;
  });
}
