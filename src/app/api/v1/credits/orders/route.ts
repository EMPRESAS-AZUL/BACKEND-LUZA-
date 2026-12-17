import { z } from "zod";
import { apiHandler, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { listOwnCreditOrders } from "@/features/credits/queries";
import { requestCreditPurchase } from "@/features/credits/service";

const bodySchema = z.object({ packageId: z.uuid() });

/** Pedidos de créditos da empresa (últimos 20). */
export async function GET() {
  return apiHandler(async () => listOwnCreditOrders(await requireApiPermission("credits:read")));
}

/** Registra um pedido de pacote; nenhuma cobrança é feita aqui. Corpo: `{ packageId }`. */
export async function POST(request: Request) {
  return apiHandler(
    async () => {
      const { packageId } = bodySchema.parse(await readJson(request));
      return requestCreditPurchase(await requireApiUser(), packageId);
    },
    { status: 201 },
  );
}
