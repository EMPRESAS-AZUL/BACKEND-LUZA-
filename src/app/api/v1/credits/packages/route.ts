import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listCreditPackages } from "@/features/credits/queries";

/** Pacotes de créditos à venda (só os ativos). */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("credits:read");
    return listCreditPackages({ activeOnly: true });
  });
}
