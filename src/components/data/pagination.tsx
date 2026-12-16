import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildHref, type RawSearchParams } from "@/lib/search-params";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type PaginationProps = {
  path: string;
  params: RawSearchParams;
  page: number;
  pageSize: number;
  total: number;
};

/** Paginação baseada em links (funciona sem JavaScript e preserva filtros). */
export function Pagination({ path, params, page, pageSize, total }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const linkClass =
    "inline-flex h-control-sm items-center gap-1 rounded-md border border-line bg-panel px-2.5 text-xs font-medium text-ink hover:bg-panel-2";
  const disabledClass = "pointer-events-none opacity-40";

  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3 border-t border-line-soft px-4 py-2.5">
      <p className="text-xs text-ink-3">
        {total === 0 ? "Nenhum registro" : `${formatNumber(from)}–${formatNumber(to)} de ${formatNumber(total)}`}
      </p>
      {pages > 1 ? (
        <div className="flex items-center gap-1.5">
          <Link
            href={buildHref(path, params, { pagina: page - 1 > 1 ? page - 1 : undefined })}
            className={cn(linkClass, page <= 1 && disabledClass)}
            aria-disabled={page <= 1}
            tabIndex={page <= 1 ? -1 : undefined}
          >
            <ChevronLeft className="size-3.5" aria-hidden /> Anterior
          </Link>
          <span className="px-1 text-xs text-ink-2">
            {page} / {pages}
          </span>
          <Link
            href={buildHref(path, params, { pagina: page + 1 })}
            className={cn(linkClass, page >= pages && disabledClass)}
            aria-disabled={page >= pages}
            tabIndex={page >= pages ? -1 : undefined}
          >
            Próxima <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      ) : null}
    </nav>
  );
}
