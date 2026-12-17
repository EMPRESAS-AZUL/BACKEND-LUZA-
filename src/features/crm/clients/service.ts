import "server-only";
import { diffChanges, recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { formatDocument } from "@/lib/br-documents";
import { assertActiveUser, assertCatalogItems } from "../shared/lookups";
import { addressSchema, clientSchema, contactSchema, type ClientData } from "./schemas";

/**
 * Clientes (PF/PJ), contatos e endereços.
 * Clientes são visíveis a toda a empresa (`clients:read`); o responsável é informativo.
 * O documento (CPF/CNPJ) é único em toda a base, inclusive entre clientes excluídos.
 */

const CLIENT_FIELDS = [
  "type",
  "name",
  "tradeName",
  "document",
  "email",
  "phone",
  "whatsapp",
  "website",
  "segmentId",
  "sourceId",
  "ownerId",
  "status",
  "notes",
] as const;

async function assertDocumentAvailable(client: DbClient, document: string | null, exceptId?: string): Promise<void> {
  if (!document) return;
  const existing = await client.client.findFirst({ where: { document }, select: { id: true, name: true, deletedAt: true } });
  if (existing && existing.id !== exceptId) {
    const detail = existing.deletedAt ? " (cliente excluído)" : ` (${existing.name})`;
    throw errors.conflict(`Já existe um cliente com o documento ${formatDocument(document)}${detail}.`, {
      document: ["Documento já cadastrado."],
    });
  }
}

async function findClient(client: DbClient, id: string) {
  const found = await client.client.findFirst({ where: { id, deletedAt: null } });
  if (!found) throw errors.notFound("Cliente");
  return found;
}

/** Inserção de cliente dentro de uma transação existente (usada também na conversão de leads). */
export async function createClientRecord(tx: DbClient, actor: Actor, data: ClientData): Promise<{ id: string; number: number }> {
  await assertDocumentAvailable(tx, data.document);
  await assertCatalogItems(tx, data);
  if (data.ownerId) await assertActiveUser(tx, actor, data.ownerId);
  const created = await tx.client.create({
    data: { ...data, ownerId: data.ownerId ?? actor.id, createdById: actor.id, organizationId: actor.organizationId },
    select: { id: true, number: true },
  });
  await recordAudit(tx, actor, {
    action: "client.created",
    entityType: "client",
    entityId: created.id,
    summary: `Cliente "${data.name}" cadastrado`,
  });
  return created;
}

export async function createClient(actor: Actor, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:create");
  const data = clientSchema.parse(input);
  return db.$transaction((tx) => createClientRecord(tx, actor, data));
}

export async function updateClient(actor: Actor, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:update");
  const data = clientSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await findClient(tx, id);
    await assertDocumentAvailable(tx, data.document, id);
    await assertCatalogItems(tx, data);
    if (data.ownerId && data.ownerId !== current.ownerId) await assertActiveUser(tx, actor, data.ownerId);
    await tx.client.update({ where: { id }, data });
    const changes = diffChanges(current, data, CLIENT_FIELDS);
    if (changes) {
      await recordAudit(tx, actor, {
        action: "client.updated",
        entityType: "client",
        entityId: id,
        summary: `Cliente "${data.name}" atualizado`,
        changes,
      });
    }
  });
}

/** Exclusão lógica. Bloqueada enquanto houver oportunidades em andamento. */
export async function deleteClient(actor: Actor, id: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:delete");
  await db.$transaction(async (tx) => {
    const current = await findClient(tx, id);
    const openDeals = await tx.deal.count({ where: { clientId: id, status: "OPEN", deletedAt: null } });
    if (openDeals > 0) {
      throw errors.businessRule(`O cliente tem ${openDeals} oportunidade(s) em andamento. Conclua-as ou exclua-as antes.`);
    }
    await tx.client.update({ where: { id }, data: { deletedAt: new Date(), status: "INACTIVE" } });
    await recordAudit(tx, actor, {
      action: "client.deleted",
      entityType: "client",
      entityId: id,
      summary: `Cliente "${current.name}" excluído`,
    });
  });
}

// -----------------------------------------------------------------------------
// Contatos
// -----------------------------------------------------------------------------

export async function saveContact(actor: Actor, clientId: string, contactId: string | null, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:update");
  const data = contactSchema.parse(input);
  return db.$transaction(async (tx) => {
    const owner = await findClient(tx, clientId);
    if (data.isPrimary) {
      await tx.clientContact.updateMany({ where: { clientId, isPrimary: true }, data: { isPrimary: false } });
    }
    if (contactId) {
      const current = await tx.clientContact.findFirst({ where: { id: contactId, clientId } });
      if (!current) throw errors.notFound("Contato");
      await tx.clientContact.update({ where: { id: contactId }, data });
      const changes = diffChanges(current, data);
      if (changes) {
        await recordAudit(tx, actor, {
          action: "client_contact.updated",
          entityType: "client_contact",
          entityId: contactId,
          summary: `Contato "${data.name}" de ${owner.name} atualizado`,
          changes,
          metadata: { clientId },
        });
      }
      return { id: contactId };
    }
    const created = await tx.clientContact.create({ data: { ...data, clientId, organizationId: actor.organizationId }, select: { id: true } });
    await recordAudit(tx, actor, {
      action: "client_contact.created",
      entityType: "client_contact",
      entityId: created.id,
      summary: `Contato "${data.name}" adicionado a ${owner.name}`,
      metadata: { clientId },
    });
    return created;
  });
}

export async function deleteContact(actor: Actor, clientId: string, contactId: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:update");
  await db.$transaction(async (tx) => {
    const owner = await findClient(tx, clientId);
    const current = await tx.clientContact.findFirst({ where: { id: contactId, clientId } });
    if (!current) throw errors.notFound("Contato");
    await tx.clientContact.delete({ where: { id: contactId } });
    await recordAudit(tx, actor, {
      action: "client_contact.deleted",
      entityType: "client_contact",
      entityId: contactId,
      summary: `Contato "${current.name}" removido de ${owner.name}`,
      metadata: { clientId },
    });
  });
}

// -----------------------------------------------------------------------------
// Endereços
// -----------------------------------------------------------------------------

export async function saveAddress(actor: Actor, clientId: string, addressId: string | null, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:update");
  const data = addressSchema.parse(input);
  return db.$transaction(async (tx) => {
    const owner = await findClient(tx, clientId);
    const isFirst = (await tx.clientAddress.count({ where: { clientId } })) === 0;
    const isPrimary = data.isPrimary || isFirst;
    if (isPrimary) {
      await tx.clientAddress.updateMany({ where: { clientId, isPrimary: true }, data: { isPrimary: false } });
    }
    if (addressId) {
      const current = await tx.clientAddress.findFirst({ where: { id: addressId, clientId } });
      if (!current) throw errors.notFound("Endereço");
      await tx.clientAddress.update({ where: { id: addressId }, data: { ...data, isPrimary: data.isPrimary || current.isPrimary } });
      const changes = diffChanges(current, data);
      if (changes) {
        await recordAudit(tx, actor, {
          action: "client_address.updated",
          entityType: "client_address",
          entityId: addressId,
          summary: `Endereço "${data.label}" de ${owner.name} atualizado`,
          changes,
          metadata: { clientId },
        });
      }
      return { id: addressId };
    }
    const created = await tx.clientAddress.create({ data: { ...data, isPrimary, clientId, organizationId: actor.organizationId }, select: { id: true } });
    await recordAudit(tx, actor, {
      action: "client_address.created",
      entityType: "client_address",
      entityId: created.id,
      summary: `Endereço "${data.label}" adicionado a ${owner.name}`,
      metadata: { clientId },
    });
    return created;
  });
}

export async function deleteAddress(actor: Actor, clientId: string, addressId: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "clients:update");
  await db.$transaction(async (tx) => {
    const owner = await findClient(tx, clientId);
    const current = await tx.clientAddress.findFirst({ where: { id: addressId, clientId } });
    if (!current) throw errors.notFound("Endereço");
    await tx.clientAddress.delete({ where: { id: addressId } });
    // Mantém um endereço principal quando houver outros.
    if (current.isPrimary) {
      const next = await tx.clientAddress.findFirst({ where: { clientId }, orderBy: { createdAt: "asc" }, select: { id: true } });
      if (next) await tx.clientAddress.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
    await recordAudit(tx, actor, {
      action: "client_address.deleted",
      entityType: "client_address",
      entityId: addressId,
      summary: `Endereço "${current.label}" removido de ${owner.name}`,
      metadata: { clientId },
    });
  });
}
