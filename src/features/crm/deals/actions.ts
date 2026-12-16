"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { createDeal, deleteDeal, moveDeal, updateDeal } from "./service";

const id = z.uuid();

function revalidateDeals(dealId?: string) {
  revalidatePath("/crm/pipeline");
  revalidatePath("/crm/oportunidades");
  if (dealId) revalidatePath(`/crm/oportunidades/${dealId}`);
  revalidatePath("/");
}

export async function createDealAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const deal = await createDeal(await requireUser(), input);
      revalidateDeals();
      return deal;
    },
    { successMessage: "Oportunidade criada." },
  );
}

export async function updateDealAction(dealId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateDeal(await requireUser(), id.parse(dealId), input);
      revalidateDeals(dealId);
      return null;
    },
    { successMessage: "Alterações salvas." },
  );
}

export async function moveDealAction(dealId: string, input: unknown): Promise<ActionResult<{ stageChanged: boolean }>> {
  return runAction(async () => {
    const result = await moveDeal(await requireUser(), id.parse(dealId), input);
    revalidateDeals(dealId);
    return result;
  });
}

export async function deleteDealAction(dealId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteDeal(await requireUser(), id.parse(dealId));
      revalidateDeals();
      return null;
    },
    { successMessage: "Oportunidade excluída." },
  );
}
