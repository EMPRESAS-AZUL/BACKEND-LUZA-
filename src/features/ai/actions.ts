"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import type { AgentEditResult } from "@/features/org-agents/service";
import { applyChatEdit, sendChatMessage } from "./service";

export async function sendChatMessageAction(agentId: string, text: string): Promise<ActionResult<{ reply: string; suggestion: string | null }>> {
  return runAction(async () => {
    const result = await sendChatMessage(await requireUser(), agentId, text);
    revalidatePath("/ia");
    return result;
  });
}

export async function applyChatEditAction(agentId: string, edit: unknown): Promise<ActionResult<AgentEditResult>> {
  return runAction(async () => {
    const result = await applyChatEdit(await requireUser(), agentId, edit);
    revalidatePath("/ia");
    revalidatePath(`/agentes/${agentId}`);
    return result;
  });
}
