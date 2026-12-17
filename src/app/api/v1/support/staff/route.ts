import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listSupportStaff } from "@/features/support/queries";

/** Equipe Azul: pessoas que podem assumir chamados. */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("support:manage");
    return listSupportStaff();
  });
}
