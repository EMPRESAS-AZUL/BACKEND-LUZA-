import type { AccessSubject } from "@/core/permissions/access";
import type { RequestContext } from "@/core/security/request-context";
import type { DensityPreference, ThemePreference } from "@/generated/prisma/enums";

/**
 * Quem executa uma operação de domínio. Serviços recebem um `Actor` explicitamente,
 * o que os mantém independentes do framework e testáveis.
 */
export type Actor = AccessSubject & {
  name?: string;
  context?: RequestContext | null;
};

export type UserPreferences = {
  theme: ThemePreference;
  density: DensityPreference;
  navCollapsed: boolean;
};

/** Usuário autenticado na requisição atual (dados mínimos necessários à interface). */
export type AuthUser = Actor & {
  name: string;
  email: string;
  jobTitle: string | null;
  sessionId: string;
  roles: { key: string; name: string }[];
  preferences: UserPreferences;
};
