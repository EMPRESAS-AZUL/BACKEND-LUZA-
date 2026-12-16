"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Kbd } from "@/components/ui/misc";
import { NativeSelect, type SelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

/** Atualiza parâmetros da URL (filtros) e volta para a primeira página. */
function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(changes: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("pagina");
    const query = params.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  return { update, pending, searchParams };
}

export function ListToolbar({ children, className }: { children?: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:flex-wrap sm:items-center", className)}>{children}</div>;
}

/** Campo de busca da tela (atalho "/"). */
export function SearchFilter({ placeholder = "Buscar…", param = "q" }: { placeholder?: string; param?: string }) {
  const { update, pending, searchParams } = useUpdateParams();
  const initial = searchParams.get(param) ?? "";
  const [value, setValue] = useState(initial);
  const lastSent = useRef(initial);

  useEffect(() => {
    const term = value.trim();
    if (term === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = term;
      update({ [param]: term || undefined });
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `update` muda a cada render; o efeito depende apenas do texto digitado.
  }, [value, param]);

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        type="search"
        data-page-search
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-control w-full rounded-md border border-line bg-panel pr-16 pl-8 text-sm text-ink placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-offset-0"
      />
      <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
        {pending ? <Loader2 className="size-3.5 animate-spin text-ink-3" aria-label="Atualizando" /> : null}
        {value ? (
          <button
            type="button"
            onClick={() => setValue("")}
            className="rounded p-0.5 text-ink-3 hover:text-ink"
            aria-label="Limpar busca"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <Kbd>/</Kbd>
        )}
      </span>
    </div>
  );
}

/** Filtro por lista de opções, refletido na URL. */
export function SelectFilter({
  param,
  label,
  options,
  allLabel = "Todos",
}: {
  param: string;
  label: string;
  options: SelectOption[];
  allLabel?: string;
}) {
  const { update, searchParams } = useUpdateParams();
  return (
    <NativeSelect
      aria-label={label}
      value={searchParams.get(param) ?? ""}
      onChange={(event) => update({ [param]: event.target.value || undefined })}
      options={[{ value: "", label: `${label}: ${allLabel}` }, ...options]}
      className="w-full sm:w-auto sm:min-w-44"
    />
  );
}
