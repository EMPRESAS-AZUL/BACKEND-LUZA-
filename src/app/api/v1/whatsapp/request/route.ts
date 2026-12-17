import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { cancelWhatsAppRequest, requestWhatsAppConnection } from "@/features/whatsapp/service";

/** Pede a conexão do número (abre um chamado para a equipe Azul). */
export async function POST(request: Request) {
  return apiHandler(async () => requestWhatsAppConnection(await requireApiUser(), await readJson(request)), { status: 201 });
}

/** Cancela o pedido de conexão em andamento. */
export async function DELETE() {
  return apiHandler(async () => {
    await cancelWhatsAppRequest(await requireApiUser());
    return null;
  });
}
