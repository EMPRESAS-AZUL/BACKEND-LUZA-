import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/core/auth/password";
import { passwordSchema } from "@/core/auth/password-policy";
import { generateSessionToken, hashSessionToken, isWellFormedSessionToken } from "@/core/auth/session";
import { decryptSecret, encryptSecret, maskSecret, parseEncryptionKey, safeEqual, sha256Hex } from "@/core/security/crypto";
import { extractRequestContext } from "@/core/security/request-context";

describe("política de senha", () => {
  it("aceita senha com tamanho mínimo, letras e números", () => {
    expect(passwordSchema.safeParse("Senha-Forte-2026").success).toBe(true);
  });

  it("rejeita senhas curtas, sem números, triviais ou repetidas", () => {
    expect(passwordSchema.safeParse("Curta1").success).toBe(false);
    expect(passwordSchema.safeParse("somenteletras").success).toBe(false);
    expect(passwordSchema.safeParse("Senha12345").success).toBe(false);
    expect(passwordSchema.safeParse("1111111111").success).toBe(false);
  });
});

describe("hash de senha (Argon2id)", () => {
  it("gera hash PHC com salt e verifica corretamente", async () => {
    const first = await hashPassword("Senha-Forte-2026");
    const second = await hashPassword("Senha-Forte-2026");
    expect(first).toMatch(/^\$argon2id\$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword(first, "Senha-Forte-2026")).toBe(true);
    expect(await verifyPassword(first, "senha-forte-2026")).toBe(false);
  });

  it("trata hash corrompido como credencial inválida", async () => {
    expect(await verifyPassword("hash-invalido", "qualquer")).toBe(false);
  });
});

describe("criptografia de segredos (AES-256-GCM)", () => {
  const key = randomBytes(32);

  it("criptografa e descriptografa com prefixo de versão", () => {
    const payload = encryptSecret("token-da-integracao", key);
    expect(payload.startsWith("v1:")).toBe(true);
    expect(payload).not.toContain("token-da-integracao");
    expect(decryptSecret(payload, { v1: key })).toBe("token-da-integracao");
  });

  it("usa IV aleatório (mesmo texto gera cifras diferentes)", () => {
    expect(encryptSecret("abc", key)).not.toBe(encryptSecret("abc", key));
  });

  it("detecta adulteração e chave errada", () => {
    const payload = encryptSecret("segredo", key);
    const parts = payload.split(":");
    const tampered = [parts[0], parts[1], parts[2], Buffer.from("outro").toString("base64url")].join(":");
    expect(() => decryptSecret(tampered, { v1: key })).toThrow();
    expect(() => decryptSecret(payload, { v1: randomBytes(32) })).toThrow();
  });

  it("permite rotação: versão sem chave disponível é recusada explicitamente", () => {
    const payload = encryptSecret("segredo", key);
    expect(() => decryptSecret(payload.replace(/^v1:/, "v2:"), { v1: key })).toThrow(/versão "v2"/);
    expect(() => decryptSecret("formato-invalido", { v1: key })).toThrow(/Formato/);
  });

  it("valida a chave de ambiente", () => {
    expect(() => parseEncryptionKey(undefined)).toThrow(/não configurada/);
    expect(() => parseEncryptionKey(randomBytes(16).toString("base64"))).toThrow(/32 bytes/);
    expect(parseEncryptionKey(key.toString("base64")).equals(key)).toBe(true);
  });

  it("mascara segredos e compara em tempo constante", () => {
    expect(maskSecret("sk-1234567890abcd")).toBe("••••••••abcd");
    expect(maskSecret("abc")).toBe("•••");
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("tokens de sessão", () => {
  it("são aleatórios, bem formados e armazenados como SHA-256", () => {
    const token = generateSessionToken();
    expect(isWellFormedSessionToken(token)).toBe(true);
    expect(generateSessionToken()).not.toBe(token);
    expect(hashSessionToken(token)).toBe(sha256Hex(token));
    expect(hashSessionToken(token)).toHaveLength(64);
  });

  it("rejeita tokens malformados antes de consultar o banco", () => {
    expect(isWellFormedSessionToken("")).toBe(false);
    expect(isWellFormedSessionToken("curto")).toBe(false);
    expect(isWellFormedSessionToken(`${"a".repeat(42)}!`)).toBe(false);
  });
});

describe("contexto da requisição", () => {
  const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1", "user-agent": "Teste/1.0" });

  it("ignora X-Forwarded-For quando o proxy não é confiável", () => {
    expect(extractRequestContext(headers, false)).toEqual({ ipAddress: null, userAgent: "Teste/1.0" });
  });

  it("usa o primeiro IP de X-Forwarded-For atrás de proxy confiável", () => {
    expect(extractRequestContext(headers, true).ipAddress).toBe("203.0.113.7");
  });

  it("limita o tamanho do user agent", () => {
    const long = new Headers({ "user-agent": "x".repeat(2000) });
    expect(extractRequestContext(long, false).userAgent).toHaveLength(512);
  });
});
