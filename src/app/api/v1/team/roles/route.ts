import { apiHandler, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { listRoles } from "@/features/team/queries";
import { createRole } from "@/features/team/service";

export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("roles:read");
    return listRoles();
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createRole(await requireApiUser(), await readJson(request)), { status: 201 });
}
