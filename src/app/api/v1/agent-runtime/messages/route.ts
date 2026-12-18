import { apiHandler, readJson } from "@/core/api/route";
import { ingestRuntimeMessage } from "@/features/agent-center/runtime";
import { requireRuntimeKey } from "@/features/agent-center/runtime-keys";

/**
 * Runtime das agentes → central. Autenticação: `Authorization: Bearer lzrt_…` (chave da empresa).
 * Corpo: `{ conversationId, agentId?, contact: { phone, name? }, message: { author, body, externalId?, sentAt? }, summary? }`.
 * A resposta traz `agentShouldReply`: falso quando a conversa foi assumida por humano,
 * aguarda humano, está encerrada ou a agente está pausada.
 */
export async function POST(request: Request) {
  return apiHandler(async () => ingestRuntimeMessage(await requireRuntimeKey(), await readJson(request)), { status: 201 });
}
