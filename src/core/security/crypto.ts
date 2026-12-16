import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Criptografia simétrica para segredos armazenados no banco (credenciais de integrações).
 *
 * - Algoritmo: AES-256-GCM (confidencialidade + integridade).
 * - Formato do texto cifrado: "v1:<iv>:<tag>:<dados>" (base64url).
 *   O prefixo de versão permite rotação de chave: uma nova chave usa "v2" e os valores
 *   antigos continuam legíveis até serem recriptografados.
 * - A chave vem de APP_ENCRYPTION_KEY (32 bytes em base64). Nunca do código-fonte.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const CURRENT_VERSION = "v1";

export function parseEncryptionKey(base64Key: string | undefined): Buffer {
  if (!base64Key) {
    throw new Error("APP_ENCRYPTION_KEY não configurada. Consulte o arquivo .env.example.");
  }
  const key = Buffer.from(base64Key, "base64");
  if (key.length !== 32) {
    throw new Error("APP_ENCRYPTION_KEY deve conter exatamente 32 bytes codificados em base64.");
  }
  return key;
}

export function encryptSecret(plainText: string, key: Buffer): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [CURRENT_VERSION, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

export function decryptSecret(payload: string, keysByVersion: Record<string, Buffer>): string {
  const [version, ivPart, tagPart, dataPart] = payload.split(":");
  if (!version || !ivPart || !tagPart || dataPart === undefined) {
    throw new Error("Formato de segredo criptografado inválido.");
  }
  const key = keysByVersion[version];
  if (!key) {
    throw new Error(`Chave de criptografia indisponível para a versão "${version}".`);
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, "base64url")), decipher.final()]).toString("utf8");
}

/** SHA-256 em hexadecimal. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Comparação em tempo constante para valores de mesmo tamanho. */
export function safeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  return bufferA.length === bufferB.length && timingSafeEqual(bufferA, bufferB);
}

/** Mascara um segredo para exibição (ex.: "••••••••a1b2"). */
export function maskSecret(secret: string, visible = 4): string {
  if (secret.length <= visible) return "•".repeat(secret.length);
  return `${"•".repeat(8)}${secret.slice(-visible)}`;
}
