import "server-only";
import { headers } from "next/headers";
import { getEnv } from "@/config/env";

export type RequestContext = {
  ipAddress: string | null;
  userAgent: string | null;
};

const MAX_USER_AGENT_LENGTH = 512;

/**
 * Extrai IP e user agent da requisição atual.
 * `X-Forwarded-For` só é considerado quando TRUST_PROXY=true (aplicação atrás de proxy confiável);
 * caso contrário, o cabeçalho poderia ser forjado pelo cliente.
 */
export function extractRequestContext(requestHeaders: Headers, trustProxy: boolean): RequestContext {
  let ipAddress: string | null = null;
  if (trustProxy) {
    const forwarded = requestHeaders.get("x-forwarded-for");
    ipAddress = forwarded?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip");
  }
  const userAgent = requestHeaders.get("user-agent");
  return {
    ipAddress: ipAddress ? ipAddress.slice(0, 64) : null,
    userAgent: userAgent ? userAgent.slice(0, MAX_USER_AGENT_LENGTH) : null,
  };
}

export async function getRequestContext(): Promise<RequestContext> {
  return extractRequestContext(await headers(), getEnv().TRUST_PROXY);
}
