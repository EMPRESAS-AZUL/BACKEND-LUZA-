import { apiHandler, requireApiPermission } from "@/core/api/route";
import { db } from "@/core/database/client";
import { getAiEditPolicy } from "@/features/credits/ledger";
import { listAllCreditOrders, listCreditPackages } from "@/features/credits/queries";

/** Pedidos de créditos de todas as empresas, pacotes (inclusive inativos) e a regra de cobrança das edições. */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("platform_credits:manage");
    const [orders, packages, policy] = await Promise.all([listAllCreditOrders(), listCreditPackages(), getAiEditPolicy(db)]);
    return { orders, packages, policy };
  });
}
