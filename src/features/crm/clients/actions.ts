"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { createClient, deleteAddress, deleteClient, deleteContact, saveAddress, saveContact, updateClient } from "./service";

const id = z.uuid();
const optionalId = z.uuid().nullable();

function revalidateClient(clientId?: string) {
  revalidatePath("/crm/clientes");
  if (clientId) revalidatePath(`/crm/clientes/${clientId}`);
}

export async function createClientAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const client = await createClient(await requireUser(), input);
      revalidateClient();
      return client;
    },
    { successMessage: "Cliente cadastrado." },
  );
}

export async function updateClientAction(clientId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateClient(await requireUser(), id.parse(clientId), input);
      revalidateClient(clientId);
      return null;
    },
    { successMessage: "Alterações salvas." },
  );
}

export async function deleteClientAction(clientId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteClient(await requireUser(), id.parse(clientId));
      revalidateClient();
      return null;
    },
    { successMessage: "Cliente excluído." },
  );
}

export async function saveContactAction(clientId: string, contactId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const saved = await saveContact(await requireUser(), id.parse(clientId), optionalId.parse(contactId), input);
      revalidateClient(clientId);
      return saved;
    },
    { successMessage: "Contato salvo." },
  );
}

export async function deleteContactAction(clientId: string, contactId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteContact(await requireUser(), id.parse(clientId), id.parse(contactId));
      revalidateClient(clientId);
      return null;
    },
    { successMessage: "Contato removido." },
  );
}

export async function saveAddressAction(clientId: string, addressId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const saved = await saveAddress(await requireUser(), id.parse(clientId), optionalId.parse(addressId), input);
      revalidateClient(clientId);
      return saved;
    },
    { successMessage: "Endereço salvo." },
  );
}

export async function deleteAddressAction(clientId: string, addressId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteAddress(await requireUser(), id.parse(clientId), id.parse(addressId));
      revalidateClient(clientId);
      return null;
    },
    { successMessage: "Endereço removido." },
  );
}
