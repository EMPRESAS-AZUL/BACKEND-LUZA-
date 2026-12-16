import { History } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { formatDateTime } from "@/lib/format";
import type { TimelineEvent } from "../timeline";

/** Histórico do registro, montado a partir da trilha de auditoria (somente leitura). */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) {
    return <EmptyState compact icon={History} title="Sem histórico" description="Nenhum evento registrado ainda." />;
  }
  return (
    <ol className="relative flex flex-col gap-4 px-5 py-4">
      {events.map((event, index) => (
        <li key={event.id} className="relative flex gap-3">
          {index < events.length - 1 ? (
            <span aria-hidden className="absolute top-3 left-[3px] h-[calc(100%+0.5rem)] w-px bg-line" />
          ) : null}
          <span aria-hidden className="relative mt-1.5 size-[7px] shrink-0 rounded-full bg-gold-mark" />
          <div className="min-w-0">
            <p className="text-sm text-ink">{event.summary}</p>
            <p className="mt-0.5 text-xs text-ink-3">
              {event.actor?.name ?? "Sistema"} · <time dateTime={event.createdAt.toISOString()}>{formatDateTime(event.createdAt)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
