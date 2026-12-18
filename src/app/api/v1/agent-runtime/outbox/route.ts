import { apiHandler } from "@/core/api/route";
import { listRuntimeOutbox } from "@/features/agent-center/runtime";
import { requireRuntimeKey } from "@/features/agent-center/runtime-keys";

/** Mensagens escritas por humanos na LuzIA que o runtime deve enviar pelo WhatsApp (até 100, mais antigas primeiro). */
export async function GET() {
  return apiHandler(async () => listRuntimeOutbox(await requireRuntimeKey()));
}
