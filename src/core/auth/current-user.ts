import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/core/database/client";
import { assertCan, can } from "@/core/permissions/access";
import {
  ALL_PERMISSION_KEYS,
  CUSTOMER_PERMISSION_KEYS,
  SUPERADMIN_ROLE_KEY,
  isPermissionKey,
  type PermissionKey,
} from "@/core/permissions/catalog";
import { getRequestContext } from "@/core/security/request-context";
import { LOGIN_PATH, PATHNAME_HEADER } from "./constants";
import { getSessionCookie } from "./session-cookie";
import { validateSessionToken } from "./session";
import type { AuthUser } from "./types";

/**
 * Camada de acesso aos dados da sessão (Data Access Layer).
 * Toda página, Server Action e Route Handler protegidos passam por aqui.
 * O resultado é memorizado por requisição com `cache` do React.
 */
/**
 * Token da sessão: cabeçalho `Authorization: Bearer` (API usada pelo frontend separado,
 * chamada de servidor para servidor) ou, na ausência dele, o cookie de sessão.
 * O token Bearer nunca é enviado automaticamente pelo navegador, então não abre brecha de CSRF.
 */
export async function getSessionToken(): Promise<string | undefined> {
  const authorization = (await headers()).get("authorization");
  const bearer = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
  return bearer ?? (await getSessionCookie());
}

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = await getSessionToken();
  if (!token) return null;

  const validation = await validateSessionToken(token);
  if (!validation.valid) return null;

  const user = await db.user.findUnique({
    where: { id: validation.session.userId },
    select: {
      id: true,
      name: true,
      email: true,
      jobTitle: true,
      status: true,
      deletedAt: true,
      mustChangePassword: true,
      organization: {
        select: { id: true, name: true, tradeName: true, kind: true, status: true, onboardingCompletedAt: true },
      },
      preference: { select: { theme: true, density: true, navCollapsed: true } },
      roles: {
        select: {
          role: {
            select: {
              key: true,
              name: true,
              permissions: { select: { permission: { select: { key: true } } } },
            },
          },
        },
      },
    },
  });
  // Usuário desativado ou empresa suspensa perdem o acesso imediatamente, mesmo com sessão aberta.
  if (!user || user.status !== "ACTIVE" || user.deletedAt || user.organization.status !== "ACTIVE") return null;

  const roles = user.roles.map(({ role }) => ({ key: role.key, name: role.name }));
  const isSuperAdmin = roles.some((role) => role.key === SUPERADMIN_ROLE_KEY);
  const isCustomer = user.organization.kind === "CUSTOMER";
  const granted: PermissionKey[] = isSuperAdmin
    ? [...ALL_PERMISSION_KEYS]
    : [
        ...new Set(
          user.roles
            .flatMap(({ role }) => role.permissions.map(({ permission }) => permission.key))
            .filter(isPermissionKey),
        ),
      ];
  // Usuário de empresa cliente nunca recebe permissão interna, mesmo por função personalizada.
  const permissions = isCustomer ? granted.filter((key) => CUSTOMER_PERMISSION_KEYS.includes(key)) : granted;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    jobTitle: user.jobTitle,
    sessionId: validation.session.sessionId,
    roles,
    permissions,
    // Superadministrador só existe na equipe interna.
    isSuperAdmin: isSuperAdmin && !isCustomer,
    organizationId: user.organization.id,
    organizationKind: user.organization.kind,
    organization: {
      id: user.organization.id,
      name: user.organization.name,
      tradeName: user.organization.tradeName,
      kind: user.organization.kind,
      onboardingCompletedAt: user.organization.onboardingCompletedAt,
    },
    mustChangePassword: user.mustChangePassword,
    context: await getRequestContext(),
    preferences: {
      theme: user.preference?.theme ?? "SYSTEM",
      density: user.preference?.density ?? "COMFORTABLE",
      navCollapsed: user.preference?.navCollapsed ?? false,
    },
  };
});

/** Caminho de retorno após o login, validado para evitar redirecionamento aberto. */
export function sanitizeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.startsWith(LOGIN_PATH)) return "/";
  return value;
}

async function loginRedirectPath(): Promise<string> {
  const pathname = (await headers()).get(PATHNAME_HEADER);
  const next = sanitizeNextPath(pathname);
  return next === "/" ? LOGIN_PATH : `${LOGIN_PATH}?next=${encodeURIComponent(next)}`;
}

/** Exige usuário autenticado; caso contrário, redireciona ao login. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(await loginRedirectPath());
  return user;
}

/**
 * Exige uma permissão (Server Actions e Route Handlers).
 * Lança AppError FORBIDDEN, convertido em resposta estruturada pela camada de ação/API.
 */
export async function requirePermission(permission: PermissionKey): Promise<AuthUser> {
  const user = await requireUser();
  assertCan(user, permission);
  return user;
}

/**
 * Verificação de permissão para páginas: retorna o resultado para que a página
 * renderize o estado de "acesso negado" mantendo a URL e o layout.
 */
export async function authorizePage(
  permission: PermissionKey,
): Promise<{ allowed: true; user: AuthUser } | { allowed: false; user: AuthUser }> {
  const user = await requireUser();
  return can(user, permission) ? { allowed: true, user } : { allowed: false, user };
}
