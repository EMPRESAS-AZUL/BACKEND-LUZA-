/**
 * Leitura segura de parâmetros de URL (filtros, busca e paginação das listagens).
 */

export type RawSearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 25;

export function stringParam(params: RawSearchParams, key: string, max = 120): string | undefined {
  const raw = params[key];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value ? value.slice(0, max) : undefined;
}

export function pageParam(params: RawSearchParams, key = "pagina"): number {
  const page = Number(stringParam(params, key));
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}

export function enumParam<T extends string>(params: RawSearchParams, key: string, values: readonly T[]): T | undefined {
  const value = stringParam(params, key);
  return value && (values as readonly string[]).includes(value) ? (value as T) : undefined;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuidParam(params: RawSearchParams, key: string): string | undefined {
  const value = stringParam(params, key, 36);
  return value && UUID_PATTERN.test(value) ? value : undefined;
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Monta a URL de uma listagem preservando os filtros atuais. */
export function buildHref(path: string, params: RawSearchParams, changes: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value) query.set(key, value);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === "") query.delete(key);
    else query.set(key, String(value));
  }
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}
