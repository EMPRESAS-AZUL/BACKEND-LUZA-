import { randomUUID } from "node:crypto";
import { hashPassword } from "@/core/auth/password";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { DEFAULT_ROLES, SUPERADMIN_ROLE_KEY, resolveRolePermissions } from "@/core/permissions/catalog";

export type TestUser = Actor & { email: string; password: string; name: string };

/** Cria um colaborador com a função indicada (as funções vêm do seed) e devolve o ator correspondente. */
export async function createTestUser(roleKey: string, options: { password?: string } = {}): Promise<TestUser> {
  const definition = DEFAULT_ROLES[roleKey];
  if (!definition) throw new Error(`Função desconhecida: ${roleKey}`);
  const role = await db.role.findUniqueOrThrow({ where: { key: roleKey } });
  const password = options.password ?? "Senha-Teste-2026";
  const email = `${roleKey}.${randomUUID()}@luzia.test`;
  const name = `Teste ${definition.name}`;
  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: role.id } },
    },
  });
  return {
    id: user.id,
    name,
    email,
    password,
    permissions: resolveRolePermissions(definition),
    isSuperAdmin: roleKey === SUPERADMIN_ROLE_KEY,
    context: { ipAddress: null, userAgent: "vitest" },
  };
}

export const unique = (prefix: string) => `${prefix} ${randomUUID().slice(0, 8)}`;
