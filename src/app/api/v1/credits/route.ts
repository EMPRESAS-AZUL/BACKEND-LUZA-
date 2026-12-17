import { apiHandler, requireApiAnyPermission } from "@/core/api/route";
import { getCreditOverview } from "@/features/credits/queries";

/** Saldo, cota grátis do mês e custos das edições (usado em Créditos e no chat das agentes). */
export async function GET() {
  return apiHandler(async () => getCreditOverview(await requireApiAnyPermission(["credits:read", "ai_chat:use"])));
}
