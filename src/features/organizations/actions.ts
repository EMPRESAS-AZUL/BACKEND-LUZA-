"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import {
  addCustomerUser,
  createCustomerOrganization,
  resetCustomerUserPassword,
  setCustomerOrganizationStatus,
  setCustomerUserStatus,
  updateCustomerOrganization,
  type CreatedCredentials,
} from "./service";

export async function createCustomerOrganizationAction(
  input: unknown,
): Promise<ActionResult<{ organizationId: string; credentials: CreatedCredentials }>> {
  return runAction(async () => {
    const result = await createCustomerOrganization(await requireUser(), input);
    revalidatePath("/admin/clientes");
    return result;
  });
}

export async function updateCustomerOrganizationAction(organizationId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateCustomerOrganization(await requireUser(), organizationId, input);
      revalidatePath(`/admin/clientes/${organizationId}`);
      return null;
    },
    { successMessage: "Empresa atualizada." },
  );
}

export async function setCustomerOrganizationStatusAction(organizationId: string, status: "ACTIVE" | "SUSPENDED"): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await setCustomerOrganizationStatus(await requireUser(), organizationId, status);
      revalidatePath("/admin/clientes", "layout");
      return null;
    },
    { successMessage: status === "SUSPENDED" ? "Empresa suspensa e sessões encerradas." : "Empresa reativada." },
  );
}

export async function addCustomerUserAction(organizationId: string, input: unknown): Promise<ActionResult<CreatedCredentials>> {
  return runAction(async () => {
    const result = await addCustomerUser(await requireUser(), organizationId, input);
    revalidatePath(`/admin/clientes/${organizationId}`);
    return result;
  });
}

export async function resetCustomerUserPasswordAction(organizationId: string, userId: string): Promise<ActionResult<CreatedCredentials>> {
  return runAction(async () => {
    const result = await resetCustomerUserPassword(await requireUser(), organizationId, userId);
    revalidatePath(`/admin/clientes/${organizationId}`);
    return result;
  });
}

export async function setCustomerUserStatusAction(
  organizationId: string,
  userId: string,
  status: "ACTIVE" | "INACTIVE",
): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await setCustomerUserStatus(await requireUser(), organizationId, userId, status);
      revalidatePath(`/admin/clientes/${organizationId}`);
      return null;
    },
    { successMessage: status === "ACTIVE" ? "Usuário reativado." : "Usuário desativado." },
  );
}
