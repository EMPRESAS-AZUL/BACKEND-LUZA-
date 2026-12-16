import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type DetailItem = { label: string; value: ReactNode; wide?: boolean };

/** Pares rótulo/valor para painéis de detalhe. Valores vazios aparecem como "—". */
export function DetailList({ items, columns = 1, className }: { items: DetailItem[]; columns?: 1 | 2; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 text-sm", columns === 2 && "sm:grid-cols-2", className)}>
      {items.map((item) => (
        <div key={item.label} className={cn("min-w-0", item.wide && columns === 2 && "sm:col-span-2")}>
          <dt className="text-xs text-ink-3">{item.label}</dt>
          <dd className="mt-0.5 break-words text-ink">{item.value === null || item.value === undefined || item.value === "" ? "—" : item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
