import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { createUser } from "@/features/team/service";
import { listUsers } from "@/features/team/queries";
import { enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

/** Equipe da empresa. Filtros: `q`, `status`, `roleId`, `page`. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("users:read");
    const query = queryOf(request);
    return listUsers(user, {
      q: stringParam(query, "q"),
      status: enumParam(query, "status", ["ACTIVE", "INACTIVE", "BLOCKED"] as const),
      roleId: uuidParam(query, "roleId"),
      page: pageParam(query, "page"),
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createUser(await requireApiUser(), await readJson(request)), { status: 201 });
}
