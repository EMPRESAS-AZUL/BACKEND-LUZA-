import { apiHandler, queryOf, requireApiPermission } from "@/core/api/route";
import { listCreditTransactions } from "@/features/credits/queries";
import { pageParam } from "@/lib/search-params";

/** Extrato de créditos da empresa, paginado (`page`). */
export async function GET(request: Request) {
  return apiHandler(async () => listCreditTransactions(await requireApiPermission("credits:read"), pageParam(queryOf(request), "page")));
}
