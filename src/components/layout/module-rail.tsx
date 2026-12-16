"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { findActiveModule, moduleHref, type NavModule } from "@/navigation/modules";

function moduleIsPlanned(navModule: NavModule): boolean {
  return navModule.groups.every((group) => group.items.every((item) => item.status === "planned"));
}

function plannedPhase(navModule: NavModule): number | undefined {
  return navModule.groups.flatMap((group) => group.items).find((item) => item.phase)?.phase;
}

/** Barra vertical de módulos (desktop). */
export function ModuleRail({ modules }: { modules: NavModule[] }) {
  const pathname = usePathname();
  const active = findActiveModule(modules, pathname);
  const main = modules.filter((navModule) => navModule.id !== "configuracoes");
  const settings = modules.find((navModule) => navModule.id === "configuracoes");

  const renderModule = (navModule: NavModule) => {
    const isActive = active?.id === navModule.id;
    const planned = moduleIsPlanned(navModule);
    const Icon = navModule.icon;
    const label = planned ? `${navModule.label} · planejado (Fase ${plannedPhase(navModule) ?? "—"})` : navModule.label;
    return (
      <li key={navModule.id}>
        <Tooltip content={label} side="right">
          <Link
            href={moduleHref(navModule)}
            aria-label={label}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex size-10 items-center justify-center rounded-lg transition-colors",
              isActive ? "bg-panel text-ink shadow-surface ring-1 ring-line" : "text-ink-2 hover:bg-panel/60 hover:text-ink",
              planned && !isActive && "text-ink-3",
            )}
          >
            {isActive ? (
              <span aria-hidden className="absolute top-2 bottom-2 -left-[9px] w-[3px] rounded-r-full bg-gold-mark" />
            ) : null}
            <Icon className="size-[18px]" aria-hidden />
            {planned ? (
              <span aria-hidden className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-ink-3/60" />
            ) : null}
          </Link>
        </Tooltip>
      </li>
    );
  };

  return (
    <nav aria-label="Módulos" className="hidden w-rail shrink-0 flex-col items-center justify-between pb-3 md:flex">
      <ul className="flex flex-col items-center gap-1.5 pt-1">{main.map(renderModule)}</ul>
      {settings ? <ul className="flex flex-col items-center gap-1.5">{renderModule(settings)}</ul> : null}
    </nav>
  );
}
