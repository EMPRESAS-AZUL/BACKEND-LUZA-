import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/current-user";
import type { AuthUser } from "@/core/auth/types";
import { AppError, errors, HTTP_STATUS_BY_CODE } from "@/core/errors/app-error";
import { toActionError } from "@/core/errors/run-action";
import { assertCan, canAny } from "@/core/permissions/access";
import type { PermissionKey } from "@/core/permissions/catalog";
import { isUuid, type RawSearchParams } from "@/lib/search-params";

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

/** Exige ao menos uma das permissões (ex.: listas auxiliares usadas por várias telas). */
export async function requireApiAnyPermission(permissions: readonly PermissionKey[]): Promise<AuthUser> {
  const user = await requireApiUser();
  if (!canAny(user, permissions)) throw errors.forbidden();
  return user;
}

/** Parâmetros de busca no mesmo formato das páginas, para reaproveitar os leitores de `@/lib/search-params`. */
export function queryOf(request: Request): RawSearchParams {
  return Object.fromEntries(new URL(request.url).searchParams);
}

/** Id de rota: fora do formato UUID responde 404 (como as páginas fazem com `notFound()`). */
export function routeId(value: string, entity = "Registro", feminine = false): string {
  if (!isUuid(value)) throw errors.notFound(entity, feminine);
  return value;
}

/** Resultado de consulta de detalhe: ausente (ou fora do escopo) vira 404. */
export function found<T>(value: T | null | undefined, entity = "Registro", feminine = false): T {
  if (value === null || value === undefined) throw errors.notFound(entity, feminine);
  return value;
}
