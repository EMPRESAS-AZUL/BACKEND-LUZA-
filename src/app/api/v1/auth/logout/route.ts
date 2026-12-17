import { apiHandler } from "@/core/api/route";
import { getSessionToken } from "@/core/auth/current-user";
import { logout } from "@/core/auth/login";
import { getRequestContext } from "@/core/security/request-context";

/** Encerra a sessão do token enviado: revoga no banco e registra auditoria. */
export async function POST() {
  return apiHandler(async () => {
    const token = await getSessionToken();
    if (token) await logout(token, await getRequestContext());
    return null;
  });
}
