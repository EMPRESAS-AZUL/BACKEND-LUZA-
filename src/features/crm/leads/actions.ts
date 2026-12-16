"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { assignLead, convertLead, createLead, deleteLead, discardLead, updateLead } from "./service";

const id = z.uuid();

function revalidateLead(leadId?: string) {
  revalidatePath("/crm/leads");
  if (leadId) revalidatePath(`/crm/leads/${leadId}`);
  revalidatePath("/");
}

export async function createLeadAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const lead = await createLead(await requireUser(), input);
      revalidateLead();
      return lead;
    },
    { successMessage: "Lead cadastrado." },
  );
}

export async function updateLeadAction(leadId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateLead(await requireUser(), id.parse(leadId), input);
      revalidateLead(leadId);
      return null;
    },
    { successMessage: "Alterações salvas." },
  );
}

export async function assignLeadAction(leadId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await assignLead(await requireUser(), id.parse(leadId), input);
      revalidateLead(leadId);
      return null;
    },
    { successMessage: "Responsável atualizado." },
  );
}

export async function discardLeadAction(leadId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await discardLead(await requireUser(), id.parse(leadId), input);
      revalidateLead(leadId);
      return null;
    },
    { successMessage: "Lead descartado." },
  );
}

export async function deleteLeadAction(leadId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteLead(await requireUser(), id.parse(leadId));
      revalidateLead();
      return null;
    },
    { successMessage: "Lead excluído." },
  );
}

export async function convertLeadAction(leadId: string, input: unknown): Promise<ActionResult<{ clientId: string; dealId: string | null }>> {
  return runAction(
    async () => {
      const result = await convertLead(await requireUser(), id.parse(leadId), input);
      revalidateLead(leadId);
      revalidatePath("/crm/clientes");
      revalidatePath("/crm/pipeline");
      return result;
    },
    { successMessage: "Lead convertido em cliente." },
  );
}
