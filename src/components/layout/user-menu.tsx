"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { LogOut, Monitor, Moon, Rows3, Rows4, Settings2, Sun } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/misc";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/features/auth/actions";
import { updatePreferencesAction } from "@/features/preferences/actions";
import { useShellUser } from "./shell-context";

type Theme = "LIGHT" | "DARK" | "SYSTEM";
type Density = "COMFORTABLE" | "COMPACT";

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme.toLowerCase();
}

export function applyDensity(density: Density) {
  document.documentElement.dataset.density = density.toLowerCase();
}

export function UserMenu() {
  const user = useShellUser();
  const [theme, setTheme] = useState<Theme>(user.preferences.theme);
  const [density, setDensity] = useState<Density>(user.preferences.density);
  const [loggingOut, startLogout] = useTransition();

  async function persist(data: { theme?: Theme; density?: Density }) {
    const result = await updatePreferencesAction(data);
    if (!result.ok) toast.error("Não foi possível salvar a preferência.", { description: result.error.message });
  }

  function changeTheme(value: string) {
    const next = value as Theme;
    setTheme(next);
    applyTheme(next);
    void persist({ theme: next });
  }

  function changeDensity(value: string) {
    const next = value as Density;
    setDensity(next);
    applyDensity(next);
    void persist({ density: next });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-panel/70 md:pr-2.5"
          aria-label={`Menu do usuário: ${user.name}`}
        >
          <Avatar name={user.name} />
          <span className="hidden max-w-36 truncate text-sm font-medium text-ink md:inline">{user.name.split(" ")[0]}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <Avatar name={user.name} className="size-9 text-xs" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-3">{user.email}</p>
            <p className="truncate text-xs font-medium text-ink-2">{user.organizationName}</p>
          </div>
        </div>
        {user.roleNames.length > 0 ? (
          <p className="px-2 pb-2 text-xs text-ink-2">{user.roleNames.join(" · ")}</p>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Tema</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={changeTheme}>
          <DropdownMenuRadioItem value="LIGHT" onSelect={(event) => event.preventDefault()}>
            <Sun /> Claro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="DARK" onSelect={(event) => event.preventDefault()}>
            <Moon /> Escuro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="SYSTEM" onSelect={(event) => event.preventDefault()}>
            <Monitor /> Do sistema
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuLabel>Densidade</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={density} onValueChange={changeDensity}>
          <DropdownMenuRadioItem value="COMFORTABLE" onSelect={(event) => event.preventDefault()}>
            <Rows3 /> Confortável
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="COMPACT" onSelect={(event) => event.preventDefault()}>
            <Rows4 /> Compacta
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/configuracoes/preferencias">
              <Settings2 /> Preferências e segurança
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            tone="danger"
            disabled={loggingOut}
            onSelect={(event) => {
              event.preventDefault();
              startLogout(() => logoutAction());
            }}
          >
            <LogOut /> Sair
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
