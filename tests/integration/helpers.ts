import { randomUUID } from "node:crypto";
import { hashPassword } from "@/core/auth/password";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import {
  CUSTOMER_PERMISSION_KEYS,
  DEFAULT_ROLES,
  SUPERADMIN_ROLE_KEY,
  isCustomerRole,
  resolveRolePermissions,
} from "@/core/permissions/catalog";
import { PLATFORM_ORGANIZATION_ID } from "@/features/organizations/constants";
import { provisionOrganizationDefaults } from "@/features/organizations/provision";

export type TestUser = Actor & { email: string; password: string; name: string };

/** Cria uma empresa cliente com o CRM padrão (origens, segmentos, funil). */
export async function createTestOrganization(name = unique("Empresa")): Promise<string> {
  const organization = await db.organization.create({
    data: { slug: `t-${randomUUID().slice(0, 12)}`, kind: "CUSTOMER", name },
    select: { id: true },
  });
  await db.$transaction((tx) => provisionOrganizationDefaults(tx, organization.id));
  await db.whatsAppChannel.create({ data: { organizationId: organization.id } });
  return organization.id;
}

/**
 * Cria um usuário com a função indicada (as funções vêm do seed) e devolve o ator correspondente.
 * Funções de cliente exigem `organizationId` de uma empresa cliente; as internas ficam na empresa Azul.
 */
export async function createTestUser(
  roleKey: string,
  options: { password?: string; organizationId?: string } = {},
): Promise<TestUser> {
  const definition = DEFAULT_ROLES[roleKey];
  if (!definition) throw new Error(`Função desconhecida: ${roleKey}`);
  const customer = isCustomerRole(roleKey);
  if (customer && !options.organizationId) throw new Error("Funções de cliente precisam de organizationId.");
  const organizationId = options.organizationId ?? PLATFORM_ORGANIZATION_ID;
  const role = await db.role.findUniqueOrThrow({ where: { key: roleKey } });
  const password = options.password ?? "Senha-Teste-2026";
  const email = `${roleKey}.${randomUUID()}@luzia.test`;
  const name = `Teste ${definition.name}`;
  const user = await db.user.create({
    data: {
      organizationId,
      name,
      email,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: role.id } },
    },
  });
  const granted = resolveRolePermissions(definition);
  return {
    id: user.id,
    name,
    email,
    password,
    organizationId,
    organizationKind: customer ? "CUSTOMER" : "PLATFORM",
    permissions: customer ? granted.filter((key) => CUSTOMER_PERMISSION_KEYS.includes(key)) : granted,
    isSuperAdmin: roleKey === SUPERADMIN_ROLE_KEY,
    context: { ipAddress: null, userAgent: "vitest" },
  };
}

export const unique = (prefix: string) => `${prefix} ${randomUUID().slice(0, 8)}`;
