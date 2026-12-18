import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (antigo middleware) — executado antes de cada requisição.
 *
 * Este servidor atende só a API (`/api/*`); as telas ficam no FRONTEND-LUZA.
 * Responsabilidades (todas leves, sem acesso ao banco):
 * 1. Fora de `/` e `/api/*`, responde 404 em JSON.
 * 2. Verificação OTIMISTA de sessão: sem `Authorization: Bearer`, responde 401.
 *    A validação real (banco, expiração, permissões) ocorre em cada rota.
 * 3. Métodos de escrita vindos de navegador com outra origem são recusados.
 * 4. Content-Security-Policy restrita: a API não serve HTML nem scripts.
 */

const PUBLIC_API_PATHS = ["/api/health", "/api/v1/auth/login"];
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

function isPublicApiPath(pathname: string): boolean {
  return PUBLIC_API_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function hasBearerToken(request: NextRequest): boolean {
  return /^Bearer\s+\S+$/i.test(request.headers.get("authorization") ?? "");
}

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  // Sem Origin: chamada de servidor para servidor (o frontend), não de navegador.
  if (!origin) return true;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

function jsonError(status: number, code: string, message: string) {
  const response = NextResponse.json({ ok: false, error: { code, message } }, { status });
  response.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname === "/api" || pathname.startsWith("/api/");

  if (!isApi && pathname !== "/") {
    return jsonError(404, "NOT_FOUND", "Rota não encontrada. Este servidor atende só a API da LuzaIA em /api/v1.");
  }

  if (isApi && !SAFE_METHODS.has(request.method) && !isSameOrigin(request)) {
    return jsonError(403, "FORBIDDEN", "Origem da requisição não permitida.");
  }

  if (isApi && !isPublicApiPath(pathname) && !hasBearerToken(request)) {
    return jsonError(401, "UNAUTHENTICATED", "Autenticação necessária.");
  }

  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  return response;
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};
