"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { contractAgent, setOrganizationAgentStatus, setOrganizationAgentWhatsapp } from "./service";

export async function setAgentStatusAction(agentId: string, status: "ACTIVE" | "PAUSED"): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await setOrganizationAgentStatus(await requireUser(), agentId, status);
      revalidatePath("/agentes", "layout");
      return null;
    },
    { successMessage: status === "ACTIVE" ? "Agente ativada." : "Agente pausada." },
  );
}

export async function setAgentWhatsappAction(agentId: string, enabled: boolean): Promise<ActionResult<null>> {
  return runAction(async () => {
    await setOrganizationAgentWhatsapp(await requireUser(), agentId, enabled);
    revalidatePath("/whatsapp");
    revalidatePath("/agentes", "layout");
    return null;
  });
}

export async function contractAgentAction(organizationId: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const result = await contractAgent(await requireUser(), organizationId, input);
      revalidatePath(`/admin/clientes/${organizationId}`);
      return result;
    },
    { successMessage: "Agente contratada para a empresa." },
  );
}
