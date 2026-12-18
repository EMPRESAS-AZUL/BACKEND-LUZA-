import { apiHandler, requireApiUser, routeId } from "@/core/api/route";
import { generateRuntimeKey, getRuntimeKeyStatus, revokeRuntimeKey } from "@/features/agent-center/runtime-keys";

type Ctx = RouteContext<"/api/v1/admin/organizations/[id]/runtime-key">;

/** Estado da chave do runtime das agentes (nunca devolve a chave). */
export async function GET(_request: Request, ctx: Ctx) {
  return apiHandler(async () => getRuntimeKeyStatus(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true)));
}

/** Gera uma chave nova e revoga a anterior. A chave só aparece nesta resposta. */
export async function POST(_request: Request, ctx: Ctx) {
  return apiHandler(async () => generateRuntimeKey(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true)), {
    status: 201,
  });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  return apiHandler(async () => {
    await revokeRuntimeKey(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true));
    return null;
  });
}
