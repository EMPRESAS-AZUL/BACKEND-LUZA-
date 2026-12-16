import "server-only";
import type { DbClient } from "@/core/database/client";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  /** Caminho interno (ex.: "/crm/leads/<id>"). Nunca URLs externas. */
  link?: string | null;
};

/** Cria uma notificação interna. Chamado pelos serviços de domínio (ex.: atribuição de lead). */
export async function notify(client: DbClient, input: NotificationInput): Promise<void> {
  const link = input.link && input.link.startsWith("/") && !input.link.startsWith("//") ? input.link : null;
  await client.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title.slice(0, 200),
      body: input.body?.slice(0, 1000) ?? null,
      link,
    },
  });
}

export type NotificationView = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export async function listNotifications(
  client: DbClient,
  userId: string,
  limit = 15,
): Promise<{ items: NotificationView[]; unread: number }> {
  const [items, unread] = await Promise.all([
    client.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    client.notification.count({ where: { userId, readAt: null } }),
  ]);
  return {
    unread,
    items: items.map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      body: item.body,
      link: item.link,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}
