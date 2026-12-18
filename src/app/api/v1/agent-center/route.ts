import { apiHandler, requireApiUser } from "@/core/api/route";
import { getAgentCenterOverview } from "@/features/agent-center/queries";

/** Painel da central de agentes: indicadores, agentes, linha do tempo e estado do WhatsApp. */
export async function GET() {
  return apiHandler(async () => getAgentCenterOverview(await requireApiUser()));
}
