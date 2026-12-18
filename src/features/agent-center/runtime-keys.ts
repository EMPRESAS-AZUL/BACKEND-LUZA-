import "server-only";
import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { AppError, errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { sha256Hex } from "@/core/security/crypto";

/**
 * Chave do runtime das agentes.
 *
 * O runtime (o serviço que de fato conversa no WhatsApp) grava conversas e eventos na
 * central pela API `/api/v1/agent-runtime/*`, autenticado por uma chave por empresa:
 * - formato `lzrt_<43 caracteres>` (256 bits aleatórios), mostrada uma única vez;
 * - o banco guarda só o SHA-256 e o prefixo, para identificar a chave na tela;
 * - uma chave ativa por empresa: gerar outra revoga a anterior.
 *
 * Gerar e revogar é da equipe Azul (`platform_orgs:manage`), por isso usa `db` direto.
 */

const KEY_PREFIX = "lzrt_";
const KEY_PATTERN = /^lzrt_[A-Za-z0-9_-]{43}$/;
/** Intervalo mínimo entre atualizações de `last_used_at`. */
const TOUCH_INTERVAL_MS = 60_000;

export type RuntimeScope = { organizationId: string; keyId: string };

export type RuntimeKeyStatus = {
  active: { prefix: string; createdAt: Date; lastUsedAt: Date | null; createdBy: string | null } | null;
};

export async function getRuntimeKeyStatus(actor: Actor, organizationId: string): Promise<RuntimeKeyStatus> {
  assertCan(actor, "platform_orgs:manage");
  const key = await db.agentRuntimeKey.findFirst({
    where: { organizationId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: { prefix: true, createdAt: true, lastUsedAt: true, createdBy: { select: { name: true } } },
  });
  return {
    active: key
      ? { prefix: key.prefix, createdAt: key.createdAt, lastUsedAt: key.lastUsedAt, createdBy: key.createdBy?.name ?? null }
      : null,
  };
}

/** Gera uma chave nova (revogando a anterior). O valor só existe nesta resposta. */
export async function generateRuntimeKey(actor: Actor, organizationId: string): Promise<{ key: string; prefix: string }> {
  assertCan(actor, "platform_orgs:manage");
  const key = `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  const prefix = key.slice(0, 11);
  await db.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({ where: { id: organizationId }, select: { kind: true, name: true } });
    if (!organization || organization.kind !== "CUSTOMER") throw errors.notFound("Empresa cliente", true);
    await tx.agentRuntimeKey.updateMany({ where: { organizationId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.agentRuntimeKey.create({ data: { organizationId, tokenHash: sha256Hex(key), prefix, createdById: actor.id } });
    await recordAudit(tx, actor, {
      action: "agent_runtime_key.generated",
      entityType: "organization",
      entityId: organizationId,
      summary: `Chave do runtime das agentes gerada para ${organization.name}`,
      metadata: { organizationId, prefix },
    });
  });
  return { key, prefix };
}

export async function revokeRuntimeKey(actor: Actor, organizationId: string): Promise<void> {
  assertCan(actor, "platform_orgs:manage");
  await db.$transaction(async (tx) => {
    const { count } = await tx.agentRuntimeKey.updateMany({
      where: { organizationId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!count) throw errors.businessRule("Esta empresa não tem chave ativa.");
    await recordAudit(tx, actor, {
      action: "agent_runtime_key.revoked",
      entityType: "organization",
      entityId: organizationId,
      summary: "Chave do runtime das agentes revogada",
      metadata: { organizationId },
    });
  });
}

/**
 * Autentica a requisição do runtime pelo cabeçalho `Authorization: Bearer lzrt_…`.
 * Chave inválida, revogada ou de empresa inativa: 401, sem dizer qual das três.
 */
export async function requireRuntimeKey(): Promise<RuntimeScope> {
  const token = (await headers()).get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token || !KEY_PATTERN.test(token)) throw invalidKey();
  const key = await db.agentRuntimeKey.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: {
      id: true,
      organizationId: true,
      revokedAt: true,
      lastUsedAt: true,
      organization: { select: { kind: true, status: true } },
    },
  });
  if (!key || key.revokedAt || key.organization.kind !== "CUSTOMER" || key.organization.status !== "ACTIVE") throw invalidKey();
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
    await db.agentRuntimeKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  }
  return { organizationId: key.organizationId, keyId: key.id };
}

function invalidKey(): AppError {
  return new AppError("UNAUTHENTICATED", "Chave do runtime inválida.");
}
