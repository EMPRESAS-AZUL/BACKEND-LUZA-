import "server-only";
import type { DbClient } from "@/core/database/client";
import type { Actor } from "@/core/auth/types";
import type { RequestContext } from "@/core/security/request-context";
import type { Prisma } from "@/generated/prisma/client";
import { sanitizeForAudit, type AuditChanges } from "./audit-diff";

export { diffChanges, sanitizeForAudit, type AuditChanges } from "./audit-diff";

export type AuditEntry = {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string | null;
  changes?: AuditChanges | null;
  metadata?: Record<string, unknown> | null;
};

/**
 * Registra um evento na trilha de auditoria.
 * Deve ser chamado dentro da mesma transação da operação auditada sempre que possível,
 * para que operação e registro sejam confirmados (ou desfeitos) juntos.
 */
export async function recordAudit(
  client: DbClient,
  actor: Pick<Actor, "id" | "context"> | null,
  entry: AuditEntry,
  context?: RequestContext | null,
): Promise<void> {
  const requestContext = context ?? actor?.context ?? null;
  await client.auditLog.create({
    data: {
      actorId: actor?.id ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      summary: entry.summary?.slice(0, 500) ?? null,
      changes: entry.changes ? (sanitizeForAudit(entry.changes) as Prisma.InputJsonValue) : undefined,
      metadata: entry.metadata ? (sanitizeForAudit(entry.metadata) as Prisma.InputJsonValue) : undefined,
      ipAddress: requestContext?.ipAddress ?? null,
      userAgent: requestContext?.userAgent ?? null,
    },
  });
}
