import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH, PATHNAME_HEADER, SESSION_COOKIE_NAMES } from "@/core/auth/constants";

/**
 * Proxy (antigo middleware) — executado antes de cada requisição.
 *
 * Responsabilidades (todas leves, sem acesso ao banco):
 * 1. Content-Security-Policy com nonce por requisição.
 * 2. Verificação OTIMISTA de sessão: sem cookie, redireciona ao login.
 *    A validação real (banco, expiração, permissões) ocorre no servidor, em cada página/ação.
 * 3. Proteção CSRF para rotas de API com métodos de escrita (verificação de Origin).
 *    Server Actions já possuem verificação de Origin nativa do Next.js.
 */

const PUBLIC_PATHS = [LOGIN_PATH, "/api/health", "/api/v1/auth/login"];
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => Boolean(request.cookies.get(name)?.value));
}

/** API do frontend separado: a sessão chega como `Authorization: Bearer <token>`. */
function hasBearerToken(request: NextRequest): boolean {
  return /^Bearer\s+\S+$/i.test(request.headers.get("authorization") ?? "");
}

function buildContentSecurityPolicy(nonce: string, isHttps: boolean): string {
  const isDev = process.env.NODE_ENV === "development";
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Estilos inline são necessários para posicionamento de componentes (popovers, tooltips).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (isHttps) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Sem Origin: requisições não originadas de navegador (ex.: ferramentas internas).
    // A ausência de cookie de sessão nessas requisições impede o uso indevido.
    return true;
  }
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi && !SAFE_METHODS.has(request.method) && !isSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Origem da requisição não permitida." } },
      { status: 403 },
    );
  }

  if (!isPublicPath(pathname) && !hasSessionCookie(request) && !(isApi && hasBearerToken(request))) {
    if (isApi) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHENTICATED", message: "Autenticação necessária." } },
        { status: 401 },
      );
    }
    const loginUrl = new URL(LOGIN_PATH, request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildContentSecurityPolicy(nonce, request.nextUrl.protocol === "https:");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  requestHeaders.set(PATHNAME_HEADER, `${pathname}${search}`);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|brand/|icons/|images/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
