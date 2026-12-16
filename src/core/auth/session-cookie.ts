import "server-only";
import { cookies } from "next/headers";
import { getEnv } from "@/config/env";
import { LOCAL_SESSION_COOKIE, SECURE_SESSION_COOKIE } from "./constants";

/**
 * Cookie de sessão:
 * - HttpOnly: inacessível a JavaScript (mitiga roubo via XSS).
 * - SameSite=Lax: não é enviado em requisições cross-site de escrita (mitiga CSRF).
 * - Secure + prefixo __Host- quando a aplicação é servida via HTTPS.
 */
function isSecureDeployment(): boolean {
  return getEnv().APP_URL.startsWith("https://");
}

export function getSessionCookieName(): string {
  return isSecureDeployment() ? SECURE_SESSION_COOKIE : LOCAL_SESSION_COOKIE;
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(getSessionCookieName(), token, {
    httpOnly: true,
    secure: isSecureDeployment(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getSessionCookie(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(getSessionCookieName())?.value;
}

export async function deleteSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete({ name: getSessionCookieName(), path: "/" });
}
