import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { listCustomerOrganizations } from "@/features/organizations/queries";
import { createCustomerOrganization } from "@/features/organizations/service";
import { enumParam, pageParam, stringParam } from "@/lib/search-params";

/** Empresas clientes. Filtros: `q`, `status` (ACTIVE/SUSPENDED), `onboarding` (pendente/concluido), `page`. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    await requireApiPermission("platform_orgs:manage");
    const query = queryOf(request);
    return listCustomerOrganizations({
      q: stringParam(query, "q"),
      status: enumParam(query, "status", ["ACTIVE", "SUSPENDED"] as const),
      onboarding: enumParam(query, "onboarding", ["pendente", "concluido"] as const),
      page: pageParam(query, "page"),
    });
  });
}

/** Cria a empresa cliente e o usuário gestor; devolve a senha provisória uma única vez. */
export async function POST(request: Request) {
  return apiHandler(async () => createCustomerOrganization(await requireApiUser(), await readJson(request)), { status: 201 });
}
