"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import {
  cancelOwnCreditOrder,
  confirmCreditOrder,
  grantCredits,
  rejectCreditOrder,
  requestCreditPurchase,
  saveCreditPackage,
  updateAiEditPolicy,
} from "./service";

export async function requestCreditPurchaseAction(packageId: string): Promise<ActionResult<{ id: string; number: number }>> {
  return runAction(
    async () => {
      const result = await requestCreditPurchase(await requireUser(), packageId);
      revalidatePath("/ia/creditos");
      return result;
    },
    { successMessage: "Pedido registrado. Os créditos entram após a confirmação do pagamento." },
  );
}

export async function cancelOwnCreditOrderAction(orderId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await cancelOwnCreditOrder(await requireUser(), orderId);
      revalidatePath("/ia/creditos");
      return null;
    },
    { successMessage: "Pedido cancelado." },
  );
}

export async function confirmCreditOrderAction(orderId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await confirmCreditOrder(await requireUser(), orderId, input);
      revalidatePath("/admin", "layout");
      return null;
    },
    { successMessage: "Pagamento confirmado e créditos lançados." },
  );
}

export async function rejectCreditOrderAction(orderId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await rejectCreditOrder(await requireUser(), orderId, input);
      revalidatePath("/admin", "layout");
      return null;
    },
    { successMessage: "Pedido cancelado." },
  );
}

export async function grantCreditsAction(organizationId: string, input: unknown): Promise<ActionResult<{ balance: number }>> {
  return runAction(
    async () => {
      const result = await grantCredits(await requireUser(), organizationId, input);
      revalidatePath(`/admin/clientes/${organizationId}`);
      return result;
    },
    { successMessage: "Créditos lançados." },
  );
}

export async function saveCreditPackageAction(packageId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const result = await saveCreditPackage(await requireUser(), packageId, input);
      revalidatePath("/admin/creditos");
      return result;
    },
    { successMessage: "Pacote salvo." },
  );
}

export async function updateAiEditPolicyAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateAiEditPolicy(await requireUser(), input);
      revalidatePath("/admin/creditos");
      return null;
    },
    { successMessage: "Regra de cobrança atualizada." },
  );
}
