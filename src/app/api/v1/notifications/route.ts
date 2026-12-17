import { apiHandler, requireApiUser } from "@/core/api/route";
import { db } from "@/core/database/client";
import { listNotifications } from "@/features/notifications/service";

/** Notificações recentes do próprio usuário e o total não lido. */
export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    return listNotifications(db, user.id);
  });
}
