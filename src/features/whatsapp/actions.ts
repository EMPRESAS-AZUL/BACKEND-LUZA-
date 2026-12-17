"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { cancelWhatsAppRequest, requestWhatsAppConnection } from "./service";

export async function requestWhatsAppConnectionAction(input: unknown): Promise<ActionResult<{ ticketId: string }>> {
  return runAction(
    async () => {
      const result = await requestWhatsAppConnection(await requireUser(), input);
      revalidatePath("/whatsapp");
      revalidatePath("/suporte");
      return result;
    },
    { successMessage: "Pedido registrado. Um chamado foi aberto para a equipe Azul." },
  );
}

export async function cancelWhatsAppRequestAction(): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await cancelWhatsAppRequest(await requireUser());
      revalidatePath("/whatsapp");
      return null;
    },
    { successMessage: "Pedido cancelado." },
  );
}
