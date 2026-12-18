import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { db } from "@/core/database/client";
import {
  ALL_PERMISSION_KEYS,
  CUSTOMER_PERMISSION_KEYS,
  SUPERADMIN_ROLE_KEY,
  isPermissionKey,
  type PermissionKey,
} from "@/core/permissions/catalog";
import { getRequestContext } from "@/core/security/request-context";
import { validateSessionToken } from "./session";
import type { AuthUser } from "./types";

/**
 * Camada de acesso aos dados da sessão (Data Access Layer).
 * Toda rota protegida da API passa por aqui. O resultado é memorizado por requisição com `cache` do React.
 */
/**
 * Token da sessão, recebido somente no cabeçalho `Authorization: Bearer`.
 * O frontend (FRONTEND-LUZA) guarda o token em cookie HttpOnly próprio e o reenvia de servidor para servidor.
 * O navegador nunca envia esse cabeçalho sozinho, então a API não fica exposta a CSRF.
 */
export async function getSessionToken(): Promise<string | undefined> {
  const authorization = (await headers()).get("authorization");
  return authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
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
