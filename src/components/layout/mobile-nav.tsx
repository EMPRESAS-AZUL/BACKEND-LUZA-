"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { findActiveModule, type NavModule } from "@/navigation/modules";
import { NavLinks } from "./nav-panel";

/** Navegação completa em gaveta para telas pequenas. */
export function MobileNav({ modules }: { modules: NavModule[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const active = findActiveModule(modules, pathname);
  const [expanded, setExpanded] = useState<string | undefined>(active?.id);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="Abrir menu de navegação">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-ground">
        <div className="flex h-topbar items-center border-b border-line px-4">
          <SheetTitle asChild>
            <span>
              <Logo />
            </span>
          </SheetTitle>
          <SheetDescription className="sr-only">Navegação entre os módulos da plataforma</SheetDescription>
        </div>
        <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto p-3">
          <ul className="flex flex-col gap-1">
            {modules.map((navModule) => {
              const Icon = navModule.icon;
              const isExpanded = expanded === navModule.id;
              return (
                <li key={navModule.id}>
                  <button
                    type="button"
                    onClick={() => setExpanded(isExpanded ? undefined : navModule.id)}
                    aria-expanded={isExpanded}
                    className={cn(
                      "flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-sm font-medium",
                      active?.id === navModule.id ? "text-ink" : "text-ink-2",
                      isExpanded && "bg-panel ring-1 ring-line",
                    )}
                  >
                    <Icon className="size-[18px]" aria-hidden />
                    {navModule.label}
                  </button>
                  {isExpanded ? (
                    <div className="py-2 pl-8">
                      <NavLinks navModule={navModule} onNavigate={() => setOpen(false)} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-line p-3 text-xs text-ink-3">
          <Link href="/configuracoes/preferencias" onClick={() => setOpen(false)} className="hover:text-ink">
            Preferências de interface
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
