"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { syncAgentsFromVault, type AgentSyncResult } from "./service";

export async function syncAgentsAction(): Promise<ActionResult<AgentSyncResult>> {
  return runAction(async () => {
    const result = await syncAgentsFromVault(await requireUser());
    revalidatePath("/admin/agentes", "layout");
    return result;
  });
}
