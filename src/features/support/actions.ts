"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { createTicket, replyToTicket, setOwnTicketOpen, updateTicket } from "./service";

export async function createTicketAction(input: unknown): Promise<ActionResult<{ id: string; number: number }>> {
  return runAction(
    async () => {
      const result = await createTicket(await requireUser(), input);
      revalidatePath("/suporte");
      return result;
    },
    { successMessage: "Chamado aberto. A equipe Azul vai responder por aqui." },
  );
}

export async function replyToTicketAction(ticketId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(async () => {
    await replyToTicket(await requireUser(), ticketId, input);
    revalidatePath(`/suporte/${ticketId}`);
    revalidatePath("/suporte");
    return null;
  });
}

export async function updateTicketAction(ticketId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateTicket(await requireUser(), ticketId, input);
      revalidatePath(`/suporte/${ticketId}`);
      revalidatePath("/suporte");
      return null;
    },
    { successMessage: "Chamado atualizado." },
  );
}

export async function setOwnTicketOpenAction(ticketId: string, open: boolean): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await setOwnTicketOpen(await requireUser(), ticketId, open);
      revalidatePath(`/suporte/${ticketId}`);
      revalidatePath("/suporte");
      return null;
    },
    { successMessage: open ? "Chamado reaberto." : "Chamado encerrado." },
  );
}
