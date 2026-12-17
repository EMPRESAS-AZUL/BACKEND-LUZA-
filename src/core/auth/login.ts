import "server-only";
import { recordAudit } from "@/core/audit/audit.service";
import { getPrismaClient } from "@/core/database/client";
import { AppError, errors } from "@/core/errors/app-error";
import type { RequestContext } from "@/core/security/request-context";
import type { PrismaClient } from "@/generated/prisma/client";
import { simulatePasswordVerification, verifyPassword } from "./password";
import { createSession, purgeStaleSessions, revokeSessionByToken } from "./session";
import type { LoginInput } from "./login-schema";

/**
 * Limites contra força bruta, avaliados em janela deslizante.
 * O limite por IP só é efetivo quando o IP real é conhecido (TRUST_PROXY=true atrás de proxy confiável).
 */
export const LOGIN_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  maxFailuresPerEmail: 5,
  maxFailuresPerIp: 25,
} as const;

const LOGIN_ATTEMPT_RETENTION_DAYS = 30;

const INVALID_CREDENTIALS_MESSAGE = "E-mail ou senha inválidos.";

export type AuthenticateResult = {
  userId: string;
  sessionId: string;
  token: string;
  expiresAt: Date;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function authenticate(
  input: LoginInput,
  context: RequestContext,
  options: { client?: PrismaClient; now?: Date } = {},
): Promise<AuthenticateResult> {
  const client = options.client ?? getPrismaClient();
  const now = options.now ?? new Date();
  const email = normalizeEmail(input.email);
  const since = new Date(now.getTime() - LOGIN_RATE_LIMIT.windowMs);

  const [emailFailures, ipFailures] = await Promise.all([
    client.loginAttempt.count({ where: { email, success: false, createdAt: { gte: since } } }),
    context.ipAddress
      ? client.loginAttempt.count({
          where: { ipAddress: context.ipAddress, success: false, createdAt: { gte: since } },
        })
      : Promise.resolve(0),
  ]);

  if (
    emailFailures >= LOGIN_RATE_LIMIT.maxFailuresPerEmail ||
    ipFailures >= LOGIN_RATE_LIMIT.maxFailuresPerIp
  ) {
    await client.loginAttempt.create({
      data: { email, ipAddress: context.ipAddress, success: false, reason: "rate_limited", createdAt: now },
    });
    throw errors.rateLimited("Muitas tentativas de acesso. Aguarde 15 minutos e tente novamente.");
  }

  const user = await client.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, status: true, deletedAt: true, organization: { select: { status: true } } },
  });

  const passwordMatches =
    user && !user.deletedAt
      ? await verifyPassword(user.passwordHash, input.password)
      : await simulatePasswordVerification(input.password);

  if (!user || user.deletedAt || !passwordMatches) {
    await client.loginAttempt.create({
      data: { email, ipAddress: context.ipAddress, success: false, reason: "invalid_credentials", createdAt: now },
    });
    await recordAudit(
      client,
      null,
      {
        action: "auth.login_failed",
        entityType: "user",
        entityId: user?.id ?? null,
        summary: "Tentativa de login com credenciais inválidas",
        metadata: { reason: "invalid_credentials" },
      },
      context,
    );
    throw new AppError("UNAUTHENTICATED", INVALID_CREDENTIALS_MESSAGE);
  }

  if (user.status !== "ACTIVE") {
    await client.loginAttempt.create({
      data: { email, ipAddress: context.ipAddress, success: false, reason: "inactive_user", createdAt: now },
    });
    await recordAudit(
      client,
      null,
      {
        action: "auth.login_blocked",
        entityType: "user",
        entityId: user.id,
        summary: "Login recusado: usuário inativo ou bloqueado",
        metadata: { status: user.status },
      },
      context,
    );
    throw new AppError("FORBIDDEN", "Seu acesso está desativado. Procure um administrador.");
  }

  if (user.organization.status !== "ACTIVE") {
    await client.loginAttempt.create({
      data: { email, ipAddress: context.ipAddress, success: false, reason: "organization_suspended", createdAt: now },
    });
    await recordAudit(
      client,
      null,
      {
        action: "auth.login_blocked",
        entityType: "user",
        entityId: user.id,
        summary: "Login recusado: empresa suspensa",
        metadata: { organizationStatus: user.organization.status },
      },
      context,
    );
    throw new AppError("FORBIDDEN", "O acesso da sua empresa está suspenso. Fale com a equipe Azul.");
  }

  const session = await client.$transaction(async (tx) => {
    const created = await createSession(tx, { userId: user.id, context, now });
    await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });
    await tx.loginAttempt.create({
      data: { email, ipAddress: context.ipAddress, success: true, createdAt: now },
    });
    await recordAudit(tx, { id: user.id, context }, {
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
      summary: "Login realizado",
      metadata: { sessionId: created.sessionId },
    });
    return created;
  });

  await housekeeping(client, now);

  return { userId: user.id, ...session };
}

export async function logout(
  token: string,
  context: RequestContext,
  options: { client?: PrismaClient } = {},
): Promise<void> {
  const client = options.client ?? getPrismaClient();
  const revoked = await revokeSessionByToken(client, token);
  if (revoked) {
    await recordAudit(client, { id: revoked.userId, context }, {
      action: "auth.logout",
      entityType: "user",
      entityId: revoked.userId,
      summary: "Logout realizado",
      metadata: { sessionId: revoked.sessionId },
    });
  }
}

/** Limpeza de registros antigos de autenticação (retenção mínima necessária — LGPD). */
async function housekeeping(client: PrismaClient, now: Date): Promise<void> {
  const threshold = new Date(now.getTime() - LOGIN_ATTEMPT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    await client.loginAttempt.deleteMany({ where: { createdAt: { lt: threshold } } });
    await purgeStaleSessions(client, LOGIN_ATTEMPT_RETENTION_DAYS);
  } catch (error) {
    console.error("[luzia] falha na limpeza de registros de autenticação", error);
  }
}
