import "server-only";
import { randomBytes } from "node:crypto";
import { getEnv } from "@/config/env";
import { db, type DbClient } from "@/core/database/client";
import { sha256Hex } from "@/core/security/crypto";
import type { RequestContext } from "@/core/security/request-context";

/**
 * Sessões persistidas no banco.
 *
 * - O token (256 bits aleatórios) só fica com o cliente (cookie HttpOnly do frontend, enviado como Bearer);
 *   o banco guarda apenas seu SHA-256.
 *   Um vazamento da tabela `sessions` não permite sequestrar sessões.
 * - Expiração absoluta (SESSION_MAX_AGE_HOURS) + expiração por inatividade
 *   (SESSION_IDLE_TIMEOUT_MINUTES), verificadas a cada requisição.
 * - Logout e desativação de usuários revogam sessões imediatamente.
 */

const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** Intervalo mínimo entre atualizações de `last_seen_at` (evita escrita a cada requisição). */
const TOUCH_INTERVAL_MS = 60_000;

export type SessionPolicy = {
  maxAgeMs: number;
  idleTimeoutMs: number;
};

export function getSessionPolicy(): SessionPolicy {
  const env = getEnv();
  return {
    maxAgeMs: env.SESSION_MAX_AGE_HOURS * 60 * 60 * 1000,
    idleTimeoutMs: env.SESSION_IDLE_TIMEOUT_MINUTES * 60 * 1000,
  };
}

export function generateSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return sha256Hex(token);
}

export function isWellFormedSessionToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

export async function createSession(
  client: DbClient,
  params: { userId: string; context: RequestContext; policy?: SessionPolicy; now?: Date },
): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const policy = params.policy ?? getSessionPolicy();
  const now = params.now ?? new Date();
  const token = generateSessionToken();
  const expiresAt = new Date(now.getTime() + policy.maxAgeMs);
  const session = await client.session.create({
    data: {
      tokenHash: hashSessionToken(token),
      userId: params.userId,
      ipAddress: params.context.ipAddress,
      userAgent: params.context.userAgent,
      createdAt: now,
      lastSeenAt: now,
      expiresAt,
    },
    select: { id: true },
  });
  return { token, sessionId: session.id, expiresAt };
}

export type ValidatedSession = {
  sessionId: string;
  userId: string;
  expiresAt: Date;
};

export type SessionInvalidReason = "malformed" | "not_found" | "revoked" | "expired" | "idle" | "user_inactive";

/**
 * Valida um token de sessão. Retorna a sessão válida ou o motivo da rejeição.
 */
export async function validateSessionToken(
  token: string,
  options: { policy?: SessionPolicy; now?: Date; client?: DbClient } = {},
): Promise<{ valid: true; session: ValidatedSession } | { valid: false; reason: SessionInvalidReason }> {
  if (!isWellFormedSessionToken(token)) return { valid: false, reason: "malformed" };

  const client = options.client ?? db;
  const policy = options.policy ?? getSessionPolicy();
  const now = options.now ?? new Date();

  const session = await client.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      lastSeenAt: true,
      revokedAt: true,
      user: { select: { status: true, deletedAt: true } },
    },
  });

  if (!session) return { valid: false, reason: "not_found" };
  if (session.revokedAt) return { valid: false, reason: "revoked" };
  if (session.expiresAt.getTime() <= now.getTime()) return { valid: false, reason: "expired" };

  if (now.getTime() - session.lastSeenAt.getTime() > policy.idleTimeoutMs) {
    await client.session.update({ where: { id: session.id }, data: { revokedAt: now } });
    return { valid: false, reason: "idle" };
  }

  if (session.user.status !== "ACTIVE" || session.user.deletedAt) {
    await client.session.update({ where: { id: session.id }, data: { revokedAt: now } });
    return { valid: false, reason: "user_inactive" };
  }

  if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await client.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
  }

  return {
    valid: true,
    session: { sessionId: session.id, userId: session.userId, expiresAt: session.expiresAt },
  };
}

export async function revokeSessionByToken(client: DbClient, token: string): Promise<{ sessionId: string; userId: string } | null> {
  if (!isWellFormedSessionToken(token)) return null;
  const session = await client.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: { id: true, userId: true, revokedAt: true },
  });
  if (!session) return null;
  if (!session.revokedAt) {
    await client.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  }
  return { sessionId: session.id, userId: session.userId };
}

export async function revokeUserSessions(
  client: DbClient,
  userId: string,
  options: { exceptSessionId?: string } = {},
): Promise<number> {
  const result = await client.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(options.exceptSessionId ? { id: { not: options.exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

/** Remove sessões expiradas ou revogadas há mais de `retentionDays` dias. */
export async function purgeStaleSessions(client: DbClient, retentionDays = 30): Promise<number> {
  const threshold = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const result = await client.session.deleteMany({
    where: { OR: [{ expiresAt: { lt: threshold } }, { revokedAt: { lt: threshold } }] },
  });
  return result.count;
}
