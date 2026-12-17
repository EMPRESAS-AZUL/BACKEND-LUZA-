"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { deleteKnowledgeEntry, saveKnowledgeEntry, setKnowledgeEntryActive } from "./service";

export async function saveKnowledgeEntryAction(entryId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const result = await saveKnowledgeEntry(await requireUser(), entryId, input);
      revalidatePath("/ia/conhecimento");
      return result;
    },
    { successMessage: "Base de conhecimento atualizada." },
  );
}

export async function setKnowledgeEntryActiveAction(entryId: string, active: boolean): Promise<ActionResult<null>> {
  return runAction(async () => {
    await setKnowledgeEntryActive(await requireUser(), entryId, active);
    revalidatePath("/ia/conhecimento");
    return null;
  });
}

export async function deleteKnowledgeEntryAction(entryId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteKnowledgeEntry(await requireUser(), entryId);
      revalidatePath("/ia/conhecimento");
      return null;
    },
    { successMessage: "Entrada excluída." },
  );
}
