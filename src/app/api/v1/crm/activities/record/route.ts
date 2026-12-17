import { apiHandler, queryOf, requireApiPermission } from "@/core/api/route";
import { listActivitiesFor, listNotesFor } from "@/features/crm/activities/queries";
import { assertRecordVisible, entityTargetOf } from "@/features/crm/shared/visibility";
import { uuidParam } from "@/lib/search-params";

/** Atividades e anotações de um registro. Informe exatamente um: leadId, clientId ou dealId. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("activities:read");
    const params = queryOf(request);
    const target = { leadId: uuidParam(params, "leadId"), clientId: uuidParam(params, "clientId"), dealId: uuidParam(params, "dealId") };
    await assertRecordVisible(user, entityTargetOf(target));
    const [activities, notes] = await Promise.all([listActivitiesFor(user, target), listNotesFor(user, target)]);
    return { activities, notes };
  });
}
