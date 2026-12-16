/**
 * Utilitários puros da auditoria: cálculo de diferenças e remoção de dados sensíveis.
 */

export type AuditChanges = Record<string, { from: unknown; to: unknown }>;

const SENSITIVE_KEY_PATTERN = /pass(word)?|secret|token|hash|credential|api[_-]?key|authorization|cookie/i;
const REDACTED = "[REDACTED]";

function normalizeValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (value !== null && typeof value === "object" && "toFixed" in value && typeof value.toString === "function") {
    // Prisma.Decimal e equivalentes: serializa como texto para preservar precisão.
    return value.toString();
  }
  return value;
}

/** Remove recursivamente campos cujo nome indique conteúdo sensível. */
export function sanitizeForAudit(input: unknown): unknown {
  if (Array.isArray(input)) return input.map(sanitizeForAudit);
  const normalized = normalizeValue(input);
  if (normalized === null || typeof normalized !== "object") return normalized;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(normalized as Record<string, unknown>)) {
    output[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : sanitizeForAudit(value);
  }
  return output;
}

function isSameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizeValue(a)) === JSON.stringify(normalizeValue(b));
}

/**
 * Calcula a diferença entre o estado anterior e o novo para os campos informados.
 * Retorna `null` quando nada mudou.
 */
export function diffChanges<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
  fields: readonly (keyof T & string)[] = Object.keys(after) as (keyof T & string)[],
): AuditChanges | null {
  const changes: AuditChanges = {};
  for (const field of fields) {
    if (!(field in after)) continue;
    const previous = before[field];
    const next = after[field];
    if (!isSameValue(previous, next)) {
      changes[field] = { from: normalizeValue(previous), to: normalizeValue(next) };
    }
  }
  return Object.keys(changes).length > 0 ? changes : null;
}
