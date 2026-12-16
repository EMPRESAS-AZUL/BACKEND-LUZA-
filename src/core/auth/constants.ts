/**
 * Constantes de autenticação compartilhadas entre o proxy (verificação otimista)
 * e a camada de sessão no servidor. Não contém segredos.
 */

/** Cookie com prefixo __Host- (exige HTTPS, Path=/ e ausência de Domain). */
export const SECURE_SESSION_COOKIE = "__Host-luzia_session";

/** Cookie usado em desenvolvimento local sobre HTTP. */
export const LOCAL_SESSION_COOKIE = "luzia_session";

export const SESSION_COOKIE_NAMES = [SECURE_SESSION_COOKIE, LOCAL_SESSION_COOKIE] as const;

/** Cabeçalho interno com o caminho solicitado, definido pelo proxy (usado no redirecionamento ao login). */
export const PATHNAME_HEADER = "x-luzia-pathname";

export const LOGIN_PATH = "/login";
