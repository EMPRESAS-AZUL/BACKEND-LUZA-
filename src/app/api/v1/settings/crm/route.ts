import { apiHandler, requireApiPermission } from "@/core/api/route";
import { getDefaultPipelineForSettings, listLeadSources, listSegments } from "@/features/settings/queries";

/** Configurações do CRM: etapas do pipeline padrão (com inativas), origens e segmentos. */
export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiPermission("crm_settings:manage");
    const [pipeline, sources, segments] = await Promise.all([getDefaultPipelineForSettings(user), listLeadSources(user), listSegments(user)]);
    return { pipeline, sources, segments };
  });
}
