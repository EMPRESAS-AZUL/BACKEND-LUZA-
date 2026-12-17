import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { SUPERADMIN_ROLE_KEY } from "@/core/permissions/catalog";
import { can } from "@/core/permissions/access";
import { getUserDetail, listActiveSessions } from "@/features/team/queries";
import { updateUser } from "@/features/team/service";

/**
 * Detalhe do usuário. As sessões (dispositivos, IPs e horários) são dados pessoais: só vêm
 * para o próprio usuário ou para quem pode administrá-lo; nos demais casos, `sessions` é `null`.
 * `current` marca a sessão desta requisição.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/team/users/[id]">) {
  return apiHandler(async () => {
    const actor = await requireApiPermission("users:read");
    const user = found(await getUserDetail(actor, routeId((await ctx.params).id, "Usuário")), "Usuário");
    const targetIsSuperAdmin = user.roles.some(({ role }) => role.key === SUPERADMIN_ROLE_KEY);
    const canManage = can(actor, "users:manage") && (!targetIsSuperAdmin || actor.isSuperAdmin);
    const sessions =
      canManage || actor.id === user.id
        ? (await listActiveSessions(user.id)).map((session) => ({ ...session, current: session.id === actor.sessionId }))
        : null;
    return { user, sessions };
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/team/users/[id]">) {
  return apiHandler(async () => {
    await updateUser(await requireApiUser(), routeId((await ctx.params).id, "Usuário"), await readJson(request));
    return null;
  });
}
