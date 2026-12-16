"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { createActivity, createNote, deleteActivity, deleteNote, setActivityStatus, updateActivity } from "./service";

const id = z.uuid();

/** Atividades e anotações aparecem em várias telas (listas, detalhes e painel inicial). */
function revalidateCrm() {
  revalidatePath("/", "layout");
}

export async function createActivityAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const activity = await createActivity(await requireUser(), input);
      revalidateCrm();
      return activity;
    },
    { successMessage: "Atividade registrada." },
  );
}

export async function updateActivityAction(activityId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateActivity(await requireUser(), id.parse(activityId), input);
      revalidateCrm();
      return null;
    },
    { successMessage: "Atividade atualizada." },
  );
}

export async function setActivityStatusAction(activityId: string, status: string): Promise<ActionResult<null>> {
  return runAction(async () => {
    await setActivityStatus(await requireUser(), id.parse(activityId), status);
    revalidateCrm();
    return null;
  });
}

export async function deleteActivityAction(activityId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteActivity(await requireUser(), id.parse(activityId));
      revalidateCrm();
      return null;
    },
    { successMessage: "Atividade excluída." },
  );
}

export async function createNoteAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const note = await createNote(await requireUser(), input);
      revalidateCrm();
      return note;
    },
    { successMessage: "Anotação registrada." },
  );
}

export async function deleteNoteAction(noteId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteNote(await requireUser(), id.parse(noteId));
      revalidateCrm();
      return null;
    },
    { successMessage: "Anotação excluída." },
  );
}
