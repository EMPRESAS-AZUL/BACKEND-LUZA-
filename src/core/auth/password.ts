import "server-only";
import { randomBytes } from "node:crypto";
import { hash, verify, type Options } from "@node-rs/argon2";

/**
 * Hash de senhas com Argon2id (algoritmo padrão da biblioteca) e parâmetros
 * recomendados pela OWASP: 19 MiB de memória, 2 iterações, paralelismo 1.
 * O resultado segue o formato PHC, que embute algoritmo, parâmetros e salt.
 */
const ARGON2_OPTIONS: Options = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    // Hash corrompido ou em formato desconhecido: tratar como credencial inválida.
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Executa uma verificação com custo equivalente quando o usuário não existe,
 * reduzindo a enumeração de contas por diferença de tempo de resposta.
 */
export async function simulatePasswordVerification(password: string): Promise<false> {
  dummyHash ??= hashPassword(randomBytes(24).toString("base64url"));
  await verifyPassword(await dummyHash, password);
  return false;
}
