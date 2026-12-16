"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmptyState } from "@/components/feedback/empty-state";
import { fetchNotificationsAction, markNotificationsReadAction } from "@/features/notifications/actions";
import type { NotificationView } from "@/features/notifications/service";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export function NotificationsMenu({ initialUnread }: { initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<NotificationView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const result = await fetchNotificationsAction();
      if (result.ok) {
        setItems(result.data.items);
        setUnread(result.data.unread);
        setError(null);
      } else {
        setError(result.error.message);
      }
    });
  }

  function markAll() {
    startTransition(async () => {
      const result = await markNotificationsReadAction({});
      if (result.ok) {
        setUnread(0);
        setItems((current) => current?.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })) ?? null);
      }
    });
  }

  return (
    <Popover onOpenChange={(open) => open && load()}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative"
          aria-label={unread > 0 ? `Notificações: ${unread} não lidas` : "Notificações"}
        >
          <Bell />
          {unread > 0 ? (
            <span className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-danger px-0.5 text-[9px] font-semibold text-on-accent">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[22rem] p-0">
        <div className="flex items-center justify-between border-b border-line-soft px-3.5 py-2.5">
          <p className="text-sm font-semibold text-ink">Notificações</p>
          <Button variant="ghost" size="sm" onClick={markAll} disabled={unread === 0 || pending}>
            <CheckCheck /> Marcar como lidas
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {error ? (
            <p className="px-4 py-6 text-center text-sm text-danger">{error}</p>
          ) : items === null ? (
            <p className="px-4 py-6 text-center text-sm text-ink-3">Carregando…</p>
          ) : items.length === 0 ? (
            <EmptyState compact icon={Bell} title="Nenhuma notificação" description="Avisos sobre atribuições e prazos aparecerão aqui." />
          ) : (
            <ul>
              {items.map((item) => {
                const content = (
                  <div className="flex gap-2.5 px-3.5 py-2.5">
                    <span
                      aria-hidden
                      className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", item.readAt ? "bg-transparent" : "bg-info")}
                    />
                    <div className="min-w-0">
                      <p className={cn("text-sm", item.readAt ? "text-ink-2" : "font-medium text-ink")}>{item.title}</p>
                      {item.body ? <p className="mt-0.5 line-clamp-2 text-xs text-ink-2">{item.body}</p> : null}
                      <p className="mt-1 text-[11px] text-ink-3">{formatRelative(item.createdAt)}</p>
                    </div>
                  </div>
                );
                return (
                  <li key={item.id} className="border-b border-line-soft last:border-b-0">
                    {item.link ? (
                      <PopoverClose asChild>
                        <Link href={item.link} className="block hover:bg-panel-2">
                          {content}
                        </Link>
                      </PopoverClose>
                    ) : (
                      content
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
