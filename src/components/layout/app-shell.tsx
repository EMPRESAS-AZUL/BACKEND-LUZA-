"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, PanelLeft, Search } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/misc";
import { Tooltip } from "@/components/ui/tooltip";
import { updatePreferencesAction } from "@/features/preferences/actions";
import { visibleModules } from "@/navigation/modules";
import { CommandPalette } from "./command-palette";
import { MobileNav } from "./mobile-nav";
import { ModuleRail } from "./module-rail";
import { NavPanel } from "./nav-panel";
import { NotificationsMenu } from "./notifications-menu";
import { QuickActionsMenu } from "./quick-actions-menu";
import { ShellUserProvider, type ShellUser } from "./shell-context";
import { UserMenu } from "./user-menu";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/**
 * Estrutura principal da área autenticada:
 * topbar (46px) · rail de módulos (58px) · painel de navegação (236px) · área de conteúdo.
 *
 * Atalhos: Ctrl/⌘+K busca global · Ctrl/⌘+B painel · "/" busca da tela · Esc fecha/limpa.
 */
export function AppShell({
  user,
  unreadNotifications,
  children,
}: {
  user: ShellUser;
  unreadNotifications: number;
  children: ReactNode;
}) {
  const router = useRouter();
  const modules = useMemo(() => visibleModules(user), [user]);
  const [navCollapsed, setNavCollapsed] = useState(user.preferences.navCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const navCollapsedRef = useRef(navCollapsed);

  const toggleNav = useCallback(() => {
    const next = !navCollapsedRef.current;
    navCollapsedRef.current = next;
    setNavCollapsed(next);
    void updatePreferencesAction({ navCollapsed: next });
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (mod && key === "b" && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        toggleNav();
        return;
      }
      if (event.key === "/" && !mod && !isTypingTarget(event.target)) {
        const pageSearch = document.querySelector<HTMLInputElement>("[data-page-search]");
        event.preventDefault();
        if (pageSearch) {
          pageSearch.focus();
          pageSearch.select();
        } else {
          setPaletteOpen(true);
        }
        return;
      }
      if (event.key === "Escape" && event.target instanceof HTMLInputElement && event.target.matches("[data-page-search]")) {
        event.target.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleNav]);

  return (
    <ShellUserProvider user={user}>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-navy px-3 py-2 text-on-navy focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <div className="flex h-dvh flex-col bg-ground">
        <header className="flex h-topbar shrink-0 items-center gap-1.5 px-2 md:gap-2 md:pr-3">
          <MobileNav modules={modules} />
          <Link href="/" className="flex w-auto items-center rounded-md px-1.5 md:w-[calc(var(--spacing-rail)-8px)] md:justify-center md:px-0 lg:w-auto lg:justify-start lg:px-2" aria-label="LuzIA — início">
            <span className="md:hidden lg:inline">
              <Logo />
            </span>
            <span className="hidden md:inline lg:hidden">
              <LogoMark />
            </span>
          </Link>
          <div className="ml-1 hidden items-center gap-0.5 md:flex">
            <Tooltip content="Painel de navegação (Ctrl+B)">
              <Button variant="ghost" size="icon-sm" onClick={toggleNav} aria-label="Mostrar ou ocultar painel de navegação" aria-pressed={!navCollapsed} className="hidden lg:inline-flex">
                <PanelLeft />
              </Button>
            </Tooltip>
            <Tooltip content="Voltar">
              <Button variant="ghost" size="icon-sm" onClick={() => router.back()} aria-label="Voltar">
                <ArrowLeft />
              </Button>
            </Tooltip>
            <Tooltip content="Avançar">
              <Button variant="ghost" size="icon-sm" onClick={() => router.forward()} aria-label="Avançar">
                <ArrowRight />
              </Button>
            </Tooltip>
          </div>

          <div className="flex flex-1 justify-center px-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-8 w-full max-w-md items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-sm text-ink-3 shadow-surface transition-colors hover:border-ink-3/40"
              aria-label="Abrir busca global"
              aria-keyshortcuts="Control+K"
            >
              <Search className="size-4" aria-hidden />
              <span className="truncate">Buscar…</span>
              <span className="ml-auto hidden items-center gap-0.5 sm:flex">
                <Kbd>Ctrl</Kbd>
                <Kbd>K</Kbd>
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1 md:gap-1.5">
            <QuickActionsMenu />
            <NotificationsMenu initialUnread={unreadNotifications} />
            <UserMenu />
          </div>
        </header>

        <div className="flex min-h-0 flex-1 md:pr-2 md:pb-2">
          <ModuleRail modules={modules} />
          <NavPanel modules={modules} collapsed={navCollapsed} />
          <main
            id="conteudo"
            tabIndex={-1}
            className="min-w-0 flex-1 overflow-y-auto border-line bg-panel outline-none max-md:border-t md:rounded-surface md:border md:shadow-surface"
          >
            <div className="mx-auto w-full max-w-[1480px] p-page">{children}</div>
          </main>
        </div>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} modules={modules} />
    </ShellUserProvider>
  );
}
