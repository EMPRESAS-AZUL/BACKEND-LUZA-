import { describe, expect, it } from "vitest";
import { authenticate, LOGIN_RATE_LIMIT, logout } from "@/core/auth/login";
import { hashSessionToken, validateSessionToken } from "@/core/auth/session";
import { db } from "@/core/database/client";
import { AppError } from "@/core/errors/app-error";
import { createTestUser } from "./helpers";

const context = { ipAddress: null, userAgent: "vitest" };

async function expectAppError(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe(code);
  return error as AppError;
}

describe("login", () => {
  it("autentica, cria sessão com token só em hash e registra auditoria", async () => {
    const user = await createTestUser("sales");
    const result = await authenticate({ email: user.email.toUpperCase(), password: user.password }, context);

    expect(result.userId).toBe(user.id);
    const session = await db.session.findUniqueOrThrow({ where: { id: result.sessionId } });
    expect(session.tokenHash).toBe(hashSessionToken(result.token));
    expect(session.tokenHash).not.toBe(result.token);

    const validation = await validateSessionToken(result.token);
    expect(validation.valid).toBe(true);

    const audit = await db.auditLog.findFirst({ where: { action: "auth.login", entityId: user.id } });
    expect(audit).not.toBeNull();
    expect(JSON.stringify({ summary: audit?.summary, metadata: audit?.metadata, changes: audit?.changes })).not.toContain(user.password);
  });

  it("recusa senha errada com mensagem genérica e registra a tentativa", async () => {
    const user = await createTestUser("sales");
    const error = await expectAppError(authenticate({ email: user.email, password: "Senha-Errada-2026" }, context), "UNAUTHENTICATED");
    expect(error.message).toBe("E-mail ou senha inválidos.");

    const unknown = await expectAppError(
      authenticate({ email: "ninguem@luzia.test", password: "Senha-Errada-2026" }, context),
      "UNAUTHENTICATED",
    );
    expect(unknown.message).toBe(error.message);

    const attempts = await db.loginAttempt.count({ where: { email: user.email, success: false } });
    expect(attempts).toBe(1);
  });

  it("bloqueia após o limite de falhas, mesmo com a senha correta", async () => {
    const user = await createTestUser("sales");
    for (let attempt = 0; attempt < LOGIN_RATE_LIMIT.maxFailuresPerEmail; attempt += 1) {
      await expectAppError(authenticate({ email: user.email, password: "Senha-Errada-2026" }, context), "UNAUTHENTICATED");
    }
    await expectAppError(authenticate({ email: user.email, password: user.password }, context), "RATE_LIMITED");

    // Fora da janela de 15 minutos, o acesso volta a ser permitido.
    const later = new Date(Date.now() + LOGIN_RATE_LIMIT.windowMs + 1000);
    const result = await authenticate({ email: user.email, password: user.password }, context, { now: later });
    expect(result.userId).toBe(user.id);
  });

  it("recusa usuário inativo", async () => {
    const user = await createTestUser("sales");
    await db.user.update({ where: { id: user.id }, data: { status: "INACTIVE" } });
    await expectAppError(authenticate({ email: user.email, password: user.password }, context), "FORBIDDEN");
  });
});

describe("sessões", () => {
  it("expira por inatividade e revoga a sessão", async () => {
    const user = await createTestUser("sales");
    const { token, sessionId } = await authenticate({ email: user.email, password: user.password }, context);
    const policy = { maxAgeMs: 12 * 3600_000, idleTimeoutMs: 60_000 };

    const result = await validateSessionToken(token, { policy, now: new Date(Date.now() + 120_000) });
    expect(result).toEqual({ valid: false, reason: "idle" });
    expect((await db.session.findUniqueOrThrow({ where: { id: sessionId } })).revokedAt).not.toBeNull();
  });

  it("expira pela duração máxima", async () => {
    const user = await createTestUser("sales");
    const { token, expiresAt } = await authenticate({ email: user.email, password: user.password }, context);
    const result = await validateSessionToken(token, { now: new Date(expiresAt.getTime() + 1000) });
    expect(result).toEqual({ valid: false, reason: "expired" });
  });

  it("invalida sessões de usuário desativado", async () => {
    const user = await createTestUser("sales");
    const { token } = await authenticate({ email: user.email, password: user.password }, context);
    await db.user.update({ where: { id: user.id }, data: { status: "INACTIVE" } });
    expect(await validateSessionToken(token)).toEqual({ valid: false, reason: "user_inactive" });
  });

  it("logout revoga a sessão imediatamente", async () => {
    const user = await createTestUser("sales");
    const { token } = await authenticate({ email: user.email, password: user.password }, context);
    await logout(token, context);
    expect(await validateSessionToken(token)).toEqual({ valid: false, reason: "revoked" });
  });

  it("recusa tokens inexistentes ou malformados", async () => {
    expect(await validateSessionToken("x")).toEqual({ valid: false, reason: "malformed" });
    expect(await validateSessionToken("a".repeat(43))).toEqual({ valid: false, reason: "not_found" });
  });
});
