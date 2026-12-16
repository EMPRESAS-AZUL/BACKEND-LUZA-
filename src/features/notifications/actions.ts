"use server";

import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import { db } from "@/core/database/client";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { listNotifications, type NotificationView } from "./service";

export async function fetchNotificationsAction(): Promise<ActionResult<{ items: NotificationView[]; unread: number }>> {
  return runAction(async () => {
    const user = await requireUser();
    return listNotifications(db, user.id);
  });
}

/** Marca notificações como lidas. Só afeta notificações do próprio usuário. */
export async function markNotificationsReadAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(async () => {
    const user = await requireUser();
    const { ids } = z.object({ ids: z.array(z.uuid()).max(100).optional() }).parse(input ?? {});
    await db.notification.updateMany({
      where: { userId: user.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
    return null;
  });
}
