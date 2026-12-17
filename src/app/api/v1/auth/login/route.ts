import { apiHandler, readJson } from "@/core/api/route";
import { authenticate } from "@/core/auth/login";
import { loginSchema } from "@/core/auth/login-schema";
import { getRequestContext } from "@/core/security/request-context";

/**
 * Login do frontend separado. Devolve o token de sessão, que o servidor do frontend guarda
 * em cookie HttpOnly próprio e reenvia em `Authorization: Bearer`. Mesmas regras do login
 * da tela: limite de tentativas, mensagem genérica e auditoria.
 */
export async function POST(request: Request) {
  return apiHandler(async () => {
    const credentials = loginSchema.parse(await readJson(request));
    const session = await authenticate(credentials, await getRequestContext());
    return { token: session.token, expiresAt: session.expiresAt };
  });
}
