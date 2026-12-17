import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listIntegrationsWithStatus } from "@/features/agents/integrations/integration-status";

/** Pontos de integração das agentes e o status de cada um neste servidor. */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("agents:read");
    return listIntegrationsWithStatus();
  });
}
