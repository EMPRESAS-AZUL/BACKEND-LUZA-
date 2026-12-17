import { apiHandler, requireApiPermission } from "@/core/api/route";
import { getWhatsAppChannel } from "@/features/whatsapp/service";

/** Canal de WhatsApp da empresa, agentes e se o provedor está conectado. */
export async function GET() {
  return apiHandler(async () => getWhatsAppChannel(await requireApiPermission("whatsapp:read")));
}
