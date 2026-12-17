import { apiHandler, queryOf, requireApiUser } from "@/core/api/route";
import { listEntityTimeline } from "@/features/crm/shared/timeline";
import { assertRecordVisible, entityTargetOf } from "@/features/crm/shared/visibility";
import { uuidParam } from "@/lib/search-params";

/** Histórico (trilha de auditoria) de um registro. Informe exatamente um: leadId, clientId ou dealId. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const params = queryOf(request);
    const entity = entityTargetOf({ leadId: uuidParam(params, "leadId"), clientId: uuidParam(params, "clientId"), dealId: uuidParam(params, "dealId") });
    await assertRecordVisible(user, entity);
    return listEntityTimeline(user, entity);
  });
}
