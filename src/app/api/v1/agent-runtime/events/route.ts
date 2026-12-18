import { apiHandler, readJson } from "@/core/api/route";
import { recordRuntimeEvent } from "@/features/agent-center/runtime";
import { requireRuntimeKey } from "@/features/agent-center/runtime-keys";

/**
 * Evento do runtime (ex.: pediu um humano, criou um lead, erro).
 * Corpo: `{ type, summary, agentId?, conversationId?, leadId?, metadata? }`.
 */
export async function POST(request: Request) {
  return apiHandler(async () => recordRuntimeEvent(await requireRuntimeKey(), await readJson(request)), { status: 201 });
}
