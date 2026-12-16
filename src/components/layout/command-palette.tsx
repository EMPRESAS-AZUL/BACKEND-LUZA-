"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Building2, CornerDownLeft, Loader2, Search, Target, UserRound, type LucideIcon } from "lucide-react";
import { can } from "@/core/permissions/access";
import { QUICK_ACTIONS } from "@/navigation/quick-actions";
import type { NavModule } from "@/navigation/modules";
import { Kbd } from "@/components/ui/misc";
import { useShellUser } from "./shell-context";

export type SearchResult = {
  type: "lead" | "client" | "deal";
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
};

const RESULT_ICONS: Record<SearchResult["type"], LucideIcon> = {
  lead: UserRound,
  client: Building2,
  deal: Target,
};

const RESULT_GROUPS: { type: SearchResult["type"]; label: string }[] = [
  { type: "lead", label: "Leads" },
  { type: "client", label: "Clientes" },
  { type: "deal", label: "Oportunidades" },
];

const itemClass =
  "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink data-[selected=true]:bg-panel-2 [&_svg]:size-4 [&_svg]:text-ink-3";

/**
 * Busca global (Ctrl+K): navegação entre módulos, ações rápidas e busca de
 * registros no servidor (respeitando permissões e escopo de propriedade).
 */
export function CommandPalette({
  open,
  onOpenChange,
  modules,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modules: NavModule[];
}) {
  const router = useRouter();
  const user = useShellUser();
  const [query, setQuery] = useState("");
  /** Resultado da última busca concluída, associado ao termo pesquisado. */
  const [search, setSearch] = useState<{ term: string; results: SearchResult[]; error: string | null }>({
    term: "",
    results: [],
    error: null,
  });

  const actions = useMemo(() => QUICK_ACTIONS.filter((action) => can(user, action.permission)), [user]);
  const term = query.trim();
  const canSearch = term.length >= 2;
  const searching = canSearch && search.term !== term;
  const results = canSearch && search.term === term ? search.results : [];
  const searchError = canSearch && search.term === term ? search.error : null;

  useEffect(() => {
    if (!canSearch) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as { results: SearchResult[] };
        setSearch({ term, results: body.results, error: null });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setSearch({ term, results: [], error: "Não foi possível buscar registros agora." });
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [term, canSearch]);

  function handleOpenChange(next: boolean) {
    if (!next) setQuery("");
    onOpenChange(next);
  }

  function go(href: string) {
    handleOpenChange(false);
    router.push(href);
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={handleOpenChange}
      label="Busca global"
      shouldFilter
      overlayClassName="fixed inset-0 z-50 bg-overlay animate-fade-in"
      contentClassName="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-surface border border-line bg-panel shadow-pop animate-scale-in"
    >
      <div className="flex items-center gap-2 border-b border-line-soft px-3.5">
        <Search className="size-4 text-ink-3" aria-hidden />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder="Buscar leads, clientes, oportunidades ou ir para…"
          className="h-12 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
        />
        {searching ? <Loader2 className="size-4 animate-spin text-ink-3" aria-label="Buscando" /> : <Kbd>Esc</Kbd>}
      </div>
      <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
        <Command.Empty className="px-3 py-8 text-center text-sm text-ink-3">
          {searching ? "Buscando…" : searchError ?? "Nenhum resultado encontrado."}
        </Command.Empty>

        {RESULT_GROUPS.map((group) => {
          const groupResults = results.filter((result) => result.type === group.type);
          if (groupResults.length === 0) return null;
          return (
            <Command.Group key={group.type} heading={group.label} className="cmdk-group">
              {groupResults.map((result) => {
                const Icon = RESULT_ICONS[result.type];
                return (
                  <Command.Item
                    key={`${result.type}-${result.id}`}
                    value={`${result.type} ${result.id} ${result.title} ${result.subtitle ?? ""}`}
                    keywords={[term]}
                    onSelect={() => go(result.href)}
                    className={itemClass}
                  >
                    <Icon aria-hidden />
                    <span className="truncate">{result.title}</span>
                    {result.subtitle ? <span className="ml-auto truncate text-xs text-ink-3">{result.subtitle}</span> : null}
                  </Command.Item>
                );
              })}
            </Command.Group>
          );
        })}

        {actions.length > 0 ? (
          <Command.Group heading="Ações rápidas" className="cmdk-group">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <Command.Item key={action.id} value={`acao ${action.label}`} onSelect={() => go(action.href)} className={itemClass}>
                  <Icon aria-hidden />
                  {action.label}
                </Command.Item>
              );
            })}
          </Command.Group>
        ) : null}

        <Command.Group heading="Ir para" className="cmdk-group">
          {modules.flatMap((navModule) =>
            navModule.groups.flatMap((group) =>
              group.items.map((item) => {
                const Icon = navModule.icon;
                return (
                  <Command.Item
                    key={item.href}
                    value={`${navModule.label} ${item.label}`}
                    keywords={item.keywords}
                    onSelect={() => go(item.href)}
                    className={itemClass}
                  >
                    <Icon aria-hidden />
                    <span>
                      {navModule.label !== item.label ? <span className="text-ink-3">{navModule.label} / </span> : null}
                      {item.label}
                    </span>
                    {item.status === "planned" ? (
                      <span className="ml-auto text-[11px] text-ink-3">Planejado · Fase {item.phase}</span>
                    ) : null}
                  </Command.Item>
                );
              }),
            ),
          )}
        </Command.Group>
      </Command.List>
      <div className="flex items-center gap-3 border-t border-line-soft px-3.5 py-2 text-[11px] text-ink-3">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> navegar
        </span>
        <span className="flex items-center gap-1">
          <Kbd>
            <CornerDownLeft className="size-3" />
          </Kbd>{" "}
          abrir
        </span>
      </div>
    </Command.Dialog>
  );
}
