import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/current-user";
import type { AuthUser } from "@/core/auth/types";
import { AppError, errors, HTTP_STATUS_BY_CODE } from "@/core/errors/app-error";
import { toActionError } from "@/core/errors/run-action";
import { assertCan } from "@/core/permissions/access";
import type { PermissionKey } from "@/core/permissions/catalog";

/**
 * API REST v1 — consumida pelo frontend separado (FRONTEND-LUZA), de servidor para servidor.
 *
 * Contrato de resposta igual ao das Server Actions (`ActionResult`):
 * - sucesso: `{ ok: true, data }` com status 200 (ou o informado);
 * - erro: `{ ok: false, error: { code, message, fieldErrors? } }` com o status HTTP do código.
 * Datas são serializadas em ISO 8601 e valores decimais como número.
 */
export async function apiHandler<T>(handler: () => Promise<T>, options: { status?: number } = {}): Promise<NextResponse> {
  try {
    const data = await handler();
    return NextResponse.json({ ok: true, data }, { status: options.status ?? 200 });
  } catch (error) {
    const apiError = toActionError(error);
    return NextResponse.json({ ok: false, error: apiError }, { status: HTTP_STATUS_BY_CODE[apiError.code] });
  }
}

/**
 * Usuário autenticado da requisição de API. Sem sessão válida: 401 (nunca redireciona).
 * Enquanto o primeiro acesso não termina (troca de senha e, em empresa cliente, o Quiz),
 * só as rotas marcadas com `allowPendingOnboarding` respondem.
 */
export async function requireApiUser(options: { allowPendingOnboarding?: boolean } = {}): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw errors.unauthenticated();
  if (!options.allowPendingOnboarding && isOnboardingPending(user)) {
    throw new AppError("FORBIDDEN", "Conclua o primeiro acesso para continuar.");
  }
  return user;
}

export async function requireApiPermission(permission: PermissionKey): Promise<AuthUser> {
  const user = await requireApiUser();
  assertCan(user, permission);
  return user;
}

export function isOnboardingPending(user: AuthUser): boolean {
  return user.mustChangePassword || (user.organization.kind === "CUSTOMER" && !user.organization.onboardingCompletedAt);
}

/** Corpo JSON da requisição; corpo ausente ou inválido vira objeto vazio (a validação Zod decide). */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
