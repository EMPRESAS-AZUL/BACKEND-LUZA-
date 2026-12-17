import { z } from "zod";
import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { db } from "@/core/database/client";

/** Marca notificações como lidas (todas, ou as `ids` informadas). Só as do próprio usuário. */
export async function POST(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const { ids } = z.object({ ids: z.array(z.uuid()).max(100).optional() }).parse(await readJson(request));
    await db.notification.updateMany({
      where: { userId: user.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
    return null;
  });
}
