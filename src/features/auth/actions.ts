"use server";

import { redirect } from "next/navigation";
import { sanitizeNextPath } from "@/core/auth/current-user";
import { LOGIN_PATH } from "@/core/auth/constants";
import { authenticate, logout } from "@/core/auth/login";
import { loginSchema } from "@/core/auth/login-schema";
import { deleteSessionCookie, getSessionCookie, setSessionCookie } from "@/core/auth/session-cookie";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { getRequestContext } from "@/core/security/request-context";

/**
 * Login. Erros de credencial retornam sempre a mesma mensagem genérica,
 * sem revelar se o e-mail existe. Server Actions possuem verificação de
 * Origin nativa do Next.js (proteção CSRF).
 */
export async function loginAction(input: unknown, nextPath?: string): Promise<ActionResult<null>> {
  const result = await runAction(async () => {
    const credentials = loginSchema.parse(input);
    const session = await authenticate(credentials, await getRequestContext());
    await setSessionCookie(session.token, session.expiresAt);
    return null;
  });
  if (!result.ok) return result;
  redirect(sanitizeNextPath(nextPath));
}

/** Encerra a sessão atual: revoga no banco, registra auditoria e remove o cookie. */
export async function logoutAction(): Promise<void> {
  const token = await getSessionCookie();
  if (token) await logout(token, await getRequestContext());
  await deleteSessionCookie();
  redirect(LOGIN_PATH);
}
