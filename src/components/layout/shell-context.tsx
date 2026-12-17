"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AccessSubject } from "@/core/permissions/access";
import type { UserPreferences } from "@/core/auth/types";

/** Dados mínimos do usuário disponíveis aos componentes do shell (apenas para exibição). */
export type ShellUser = AccessSubject & {
  name: string;
  email: string;
  jobTitle: string | null;
  roleNames: string[];
  preferences: UserPreferences;
  /** Empresa do usuário (cliente ou equipe Azul). */
  organizationName: string;
};

const ShellUserContext = createContext<ShellUser | null>(null);

export function ShellUserProvider({ user, children }: { user: ShellUser; children: ReactNode }) {
  return <ShellUserContext.Provider value={user}>{children}</ShellUserContext.Provider>;
}

export function useShellUser(): ShellUser {
  const user = useContext(ShellUserContext);
  if (!user) throw new Error("useShellUser deve ser usado dentro de ShellUserProvider.");
  return user;
}
