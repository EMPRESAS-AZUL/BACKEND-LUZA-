import "server-only";
import { randomBytes } from "node:crypto";
import { recordAudit } from "@/core/audit/audit.service";
import { normalizeEmail } from "@/core/auth/login";
import { hashPassword } from "@/core/auth/password";
import { passwordSchema } from "@/core/auth/password-policy";
import { revokeUserSessions } from "@/core/auth/session";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { db } from "@/core/database/client";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { provisionOrganizationDefaults } from "./provision";
import { customerUserSchema, organizationCreateSchema, organizationSchema } from "./schemas";

/** Senha provisória forte; o cliente é obrigado a trocá-la no primeiro acesso. */
export function generateTemporaryPassword(): string {
  for (;;) {
    const candidate = `${randomBytes(12).toString("base64url")}7a`;
    if (passwordSchema.safeParse(candidate).success) return candidate;
  }
}

function slugify(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "empresa"
  );
}

async function uniqueSlug(tx: DbClient, base: string): Promise<string> {
  const root = slugify(base);
  for (let attempt = 0; attempt < 50; attempt++) {
    const slug = attempt === 0 ? root : `${root}-${attempt + 1}`;
    if (!(await tx.organization.count({ where: { slug } }))) return slug;
  }
  return `${root}-${randomBytes(3).toString("hex")}`;
}

async function createCustomerUser(
  tx: DbClient,
  actor: Actor,
  organizationId: string,
  input: { name: string; email: string; roleKey: "customer_owner" | "customer_member" },
) {
  const email = normalizeEmail(input.email);
  if (await tx.user.findUnique({ where: { email }, select: { id: true } })) {
    throw errors.conflict("Já existe um usuário com este e-mail.", { email: ["E-mail já cadastrado."], ownerEmail: ["E-mail já cadastrado."] });
  }
  const role = await tx.role.findUniqueOrThrow({ where: { key: input.roleKey }, select: { id: true } });
  const temporaryPassword = generateTemporaryPassword();
  const user = await tx.user.create({
    data: {
      organizationId,
      name: input.name,
      email,
      passwordHash: await hashPassword(temporaryPassword),
      passwordChangedAt: new Date(),
      mustChangePassword: true,
      preference: { create: {} },
      roles: { create: { roleId: role.id, grantedById: actor.id } },
    },
    select: { id: true, email: true },
  });
  return { ...user, temporaryPassword };
}

export type CreatedCredentials = { userId: string; email: string; temporaryPassword: string };

/**
 * Cadastra uma empresa cliente com seu gestor. Devolve a senha provisória UMA vez, para
 * entrega por canal seguro (o envio por e-mail ainda não está configurado).
 */
export async function createCustomerOrganization(
  actor: Actor,
  input: unknown,
): Promise<{ organizationId: string; credentials: CreatedCredentials }> {
  assertCan(actor, "platform_orgs:manage");
  const data = organizationCreateSchema.parse(input);
  return db.$transaction(async (tx) => {
    if (data.document && (await tx.organization.count({ where: { document: data.document } }))) {
      throw errors.conflict("Já existe uma empresa com este documento.", { document: ["Documento já cadastrado."] });
    }
    const organization = await tx.organization.create({
      data: {
        slug: await uniqueSlug(tx, data.tradeName ?? data.name),
        kind: "CUSTOMER",
        name: data.name,
        tradeName: data.tradeName,
        document: data.document,
        email: data.email,
        phone: data.phone,
        freeEditsPerMonth: data.freeEditsPerMonth,
      },
      select: { id: true },
    });
    await provisionOrganizationDefaults(tx, organization.id);
    await tx.whatsAppChannel.create({ data: { organizationId: organization.id } });
    const owner = await createCustomerUser(tx, actor, organization.id, { name: data.ownerName, email: data.ownerEmail, roleKey: "customer_owner" });
    await recordAudit(tx, actor, {
      action: "organization.created",
      entityType: "organization",
      entityId: organization.id,
      summary: `Empresa cliente ${data.tradeName ?? data.name} cadastrada`,
      metadata: { ownerId: owner.id },
    });
    return { organizationId: organization.id, credentials: { userId: owner.id, email: owner.email, temporaryPassword: owner.temporaryPassword } };
  });
}

export async function updateCustomerOrganization(actor: Actor, organizationId: string, input: unknown): Promise<void> {
  assertCan(actor, "platform_orgs:manage");
  const data = organizationSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await tx.organization.findUnique({ where: { id: organizationId } });
    if (!current || current.kind !== "CUSTOMER") throw errors.notFound("Empresa cliente", true);
    if (data.document && data.document !== current.document && (await tx.organization.count({ where: { document: data.document } }))) {
      throw errors.conflict("Já existe uma empresa com este documento.", { document: ["Documento já cadastrado."] });
    }
    await tx.organization.update({ where: { id: organizationId }, data });
    await recordAudit(tx, actor, {
      action: "organization.updated",
      entityType: "organization",
      entityId: organizationId,
      summary: `Empresa ${data.tradeName ?? data.name} atualizada`,
    });
  });
}

/** Suspender encerra as sessões abertas de todos os usuários da empresa. */
export async function setCustomerOrganizationStatus(actor: Actor, organizationId: string, status: "ACTIVE" | "SUSPENDED"): Promise<void> {
  assertCan(actor, "platform_orgs:manage");
  await db.$transaction(async (tx) => {
    const current = await tx.organization.findUnique({ where: { id: organizationId }, select: { kind: true, status: true, name: true } });
    if (!current || current.kind !== "CUSTOMER") throw errors.notFound("Empresa cliente", true);
    if (current.status === status) return;
    await tx.organization.update({ where: { id: organizationId }, data: { status } });
    if (status === "SUSPENDED") {
      const users = await tx.user.findMany({ where: { organizationId }, select: { id: true } });
      for (const user of users) await revokeUserSessions(tx, user.id);
    }
    await recordAudit(tx, actor, {
      action: status === "SUSPENDED" ? "organization.suspended" : "organization.reactivated",
      entityType: "organization",
      entityId: organizationId,
      summary: `Empresa ${current.name} ${status === "SUSPENDED" ? "suspensa" : "reativada"}`,
    });
  });
}

export async function addCustomerUser(actor: Actor, organizationId: string, input: unknown): Promise<CreatedCredentials> {
  assertCan(actor, "platform_orgs:manage");
  const data = customerUserSchema.parse(input);
  return db.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({ where: { id: organizationId }, select: { kind: true } });
    if (!organization || organization.kind !== "CUSTOMER") throw errors.notFound("Empresa cliente", true);
    const user = await createCustomerUser(tx, actor, organizationId, data);
    await recordAudit(tx, actor, {
      action: "user.created",
      entityType: "user",
      entityId: user.id,
      summary: `Usuário ${data.name} criado na empresa cliente`,
      metadata: { organizationId, role: data.roleKey },
    });
    return { userId: user.id, email: user.email, temporaryPassword: user.temporaryPassword };
  });
}

/** Gera nova senha provisória para um usuário de empresa cliente e encerra suas sessões. */
export async function resetCustomerUserPassword(actor: Actor, organizationId: string, userId: string): Promise<CreatedCredentials> {
  assertCan(actor, "platform_orgs:manage");
  return db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, organizationId, deletedAt: null, organization: { kind: "CUSTOMER" } },
      select: { id: true, email: true },
    });
    if (!user) throw errors.notFound("Usuário");
    const temporaryPassword = generateTemporaryPassword();
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(temporaryPassword), passwordChangedAt: new Date(), mustChangePassword: true },
    });
    await revokeUserSessions(tx, userId);
    await recordAudit(tx, actor, {
      action: "user.password_reset",
      entityType: "user",
      entityId: userId,
      summary: "Senha provisória gerada pela equipe Azul",
      metadata: { organizationId },
    });
    return { userId, email: user.email, temporaryPassword };
  });
}

export async function setCustomerUserStatus(actor: Actor, organizationId: string, userId: string, status: "ACTIVE" | "INACTIVE"): Promise<void> {
  assertCan(actor, "platform_orgs:manage");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, organizationId, deletedAt: null, organization: { kind: "CUSTOMER" } },
      select: { id: true, name: true },
    });
    if (!user) throw errors.notFound("Usuário");
    await tx.user.update({ where: { id: userId }, data: { status } });
    if (status !== "ACTIVE") await revokeUserSessions(tx, userId);
    await recordAudit(tx, actor, {
      action: status === "ACTIVE" ? "user.activated" : "user.deactivated",
      entityType: "user",
      entityId: userId,
      summary: `Usuário ${user.name} ${status === "ACTIVE" ? "reativado" : "desativado"}`,
      metadata: { organizationId },
    });
  });
}
