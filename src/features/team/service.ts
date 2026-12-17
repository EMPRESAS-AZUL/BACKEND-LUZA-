import "server-only";
import { recordAudit, diffChanges } from "@/core/audit/audit.service";
import { normalizeEmail } from "@/core/auth/login";
import { hashPassword, verifyPassword } from "@/core/auth/password";
import { revokeUserSessions } from "@/core/auth/session";
import type { Actor } from "@/core/auth/types";
import { db, type DbClient } from "@/core/database/client";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { SUPERADMIN_ROLE_KEY, isCustomerRole, isPermissionKey } from "@/core/permissions/catalog";
import {
  ownPasswordChangeSchema,
  passwordResetSchema,
  roleSchema,
  userCreateSchema,
  userUpdateSchema,
} from "./schemas";

/**
 * Regras de gestão de colaboradores e funções.
 * - Somente superadministradores concedem ou removem a função de superadministrador.
 * - A plataforma nunca fica sem ao menos um superadministrador ativo.
 * - Desativar um usuário ou redefinir sua senha encerra todas as suas sessões.
 */

async function activeSuperAdminCount(client: DbClient, excludeUserId?: string): Promise<number> {
  return client.user.count({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      roles: { some: { role: { key: SUPERADMIN_ROLE_KEY } } },
    },
  });
}

export async function resolveRoles(client: DbClient, actor: Actor, roleIds: string[], audience: "internal" | "customer" = "internal") {
  const roles = await client.role.findMany({ where: { id: { in: roleIds } }, select: { id: true, key: true, name: true } });
  if (roles.length !== new Set(roleIds).size) throw errors.validation({ roleIds: ["Função inválida."] });
  // Funções de cliente só para usuários de empresas clientes, e vice-versa.
  if (roles.some((role) => isCustomerRole(role.key) !== (audience === "customer"))) {
    throw errors.validation({
      roleIds: [audience === "customer" ? "Use uma função de cliente." : "Funções de cliente não podem ser dadas à equipe interna."],
    });
  }
  if (roles.some((role) => role.key === SUPERADMIN_ROLE_KEY) && !actor.isSuperAdmin) {
    throw errors.forbidden("Somente superadministradores podem conceder a função de superadministrador.");
  }
  return roles;
}

async function assertDepartment(client: DbClient, departmentId: string | null) {
  if (!departmentId) return;
  const exists = await client.department.count({ where: { id: departmentId, active: true } });
  if (!exists) throw errors.validation({ departmentId: ["Departamento inválido."] });
}

export async function createUser(actor: Actor, input: unknown): Promise<{ id: string }> {
  assertCan(actor, "users:manage");
  const data = userCreateSchema.parse(input);
  const email = normalizeEmail(data.email);
  const passwordHash = await hashPassword(data.password);

  return db.$transaction(async (tx) => {
    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) {
      throw errors.conflict("Já existe um usuário com este e-mail.", { email: ["E-mail já cadastrado."] });
    }
    const roles = await resolveRoles(tx, actor, data.roleIds);
    await assertDepartment(tx, data.departmentId);

    const user = await tx.user.create({
      data: {
        name: data.name,
        email,
        passwordHash,
        passwordChangedAt: new Date(),
        jobTitle: data.jobTitle,
        phone: data.phone,
        departmentId: data.departmentId,
        organizationId: actor.organizationId,
        preference: { create: {} },
        roles: { create: roles.map((role) => ({ roleId: role.id, grantedById: actor.id })) },
      },
      select: { id: true },
    });
    await recordAudit(tx, actor, {
      action: "user.created",
      entityType: "user",
      entityId: user.id,
      summary: `Usuário ${data.name} criado`,
      metadata: { roles: roles.map((role) => role.key) },
    });
    return user;
  });
}

export async function updateUser(actor: Actor, userId: string, input: unknown): Promise<void> {
  assertCan(actor, "users:manage");
  const data = userUpdateSchema.parse(input);
  const email = normalizeEmail(data.email);

  await db.$transaction(async (tx) => {
    const current = await tx.user.findFirst({
      where: { id: userId, organizationId: actor.organizationId, deletedAt: null },
      include: { roles: { include: { role: { select: { id: true, key: true } } } } },
    });
    if (!current) throw errors.notFound("Usuário");

    const currentKeys = current.roles.map(({ role }) => role.key);
    if (currentKeys.includes(SUPERADMIN_ROLE_KEY) && !actor.isSuperAdmin) {
      throw errors.forbidden("Somente superadministradores podem editar outro superadministrador.");
    }
    if (email !== current.email) {
      const taken = await tx.user.findUnique({ where: { email }, select: { id: true } });
      if (taken) throw errors.conflict("Já existe um usuário com este e-mail.", { email: ["E-mail já cadastrado."] });
    }
    const roles = await resolveRoles(tx, actor, data.roleIds);
    await assertDepartment(tx, data.departmentId);

    const nextKeys = roles.map((role) => role.key);
    const losingSuperAdmin = currentKeys.includes(SUPERADMIN_ROLE_KEY) && !nextKeys.includes(SUPERADMIN_ROLE_KEY);
    if (losingSuperAdmin && (await activeSuperAdminCount(tx, userId)) === 0) {
      throw errors.businessRule("A plataforma precisa de ao menos um superadministrador ativo.");
    }

    const after = {
      name: data.name,
      email,
      jobTitle: data.jobTitle,
      phone: data.phone,
      departmentId: data.departmentId,
    };
    await tx.user.update({ where: { id: userId }, data: after });

    const currentRoleIds = new Set(current.roles.map(({ role }) => role.id));
    const nextRoleIds = new Set(roles.map((role) => role.id));
    const removed = [...currentRoleIds].filter((id) => !nextRoleIds.has(id));
    const added = [...nextRoleIds].filter((id) => !currentRoleIds.has(id));
    if (removed.length > 0) await tx.userRole.deleteMany({ where: { userId, roleId: { in: removed } } });
    if (added.length > 0) {
      await tx.userRole.createMany({ data: added.map((roleId) => ({ userId, roleId, grantedById: actor.id })) });
    }

    const changes = diffChanges(
      { name: current.name, email: current.email, jobTitle: current.jobTitle, phone: current.phone, departmentId: current.departmentId },
      after,
    );
    const rolesChanged = removed.length > 0 || added.length > 0;
    if (changes || rolesChanged) {
      await recordAudit(tx, actor, {
        action: "user.updated",
        entityType: "user",
        entityId: userId,
        summary: `Usuário ${data.name} atualizado`,
        changes: {
          ...(changes ?? {}),
          ...(rolesChanged ? { roles: { from: currentKeys, to: nextKeys } } : {}),
        },
      });
    }
  });
}

export async function setUserStatus(actor: Actor, userId: string, status: "ACTIVE" | "INACTIVE"): Promise<void> {
  assertCan(actor, "users:manage");
  if (userId === actor.id && status !== "ACTIVE") {
    throw errors.businessRule("Você não pode desativar o seu próprio acesso.");
  }
  await db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, organizationId: actor.organizationId, deletedAt: null },
      select: { id: true, name: true, status: true, roles: { select: { role: { select: { key: true } } } } },
    });
    if (!user) throw errors.notFound("Usuário");
    if (user.status === status) return;
    const isSuperAdmin = user.roles.some(({ role }) => role.key === SUPERADMIN_ROLE_KEY);
    if (isSuperAdmin && !actor.isSuperAdmin) {
      throw errors.forbidden("Somente superadministradores podem alterar outro superadministrador.");
    }
    if (isSuperAdmin && status !== "ACTIVE" && (await activeSuperAdminCount(tx, userId)) === 0) {
      throw errors.businessRule("A plataforma precisa de ao menos um superadministrador ativo.");
    }
    await tx.user.update({ where: { id: userId }, data: { status } });
    const revoked = status === "ACTIVE" ? 0 : await revokeUserSessions(tx, userId);
    await recordAudit(tx, actor, {
      action: status === "ACTIVE" ? "user.activated" : "user.deactivated",
      entityType: "user",
      entityId: userId,
      summary: `${user.name} ${status === "ACTIVE" ? "reativado" : "desativado"}`,
      changes: { status: { from: user.status, to: status } },
      metadata: revoked ? { revokedSessions: revoked } : null,
    });
  });
}

export async function resetUserPassword(actor: Actor, userId: string, input: unknown): Promise<void> {
  assertCan(actor, "users:manage");
  const data = passwordResetSchema.parse(input);
  const target = await db.user.findFirst({
    where: { id: userId, organizationId: actor.organizationId, deletedAt: null },
    select: { id: true, name: true, roles: { select: { role: { select: { key: true } } } } },
  });
  if (!target) throw errors.notFound("Usuário");
  if (target.roles.some(({ role }) => role.key === SUPERADMIN_ROLE_KEY) && !actor.isSuperAdmin) {
    throw errors.forbidden("Somente superadministradores podem redefinir a senha de outro superadministrador.");
  }
  const passwordHash = await hashPassword(data.password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: new Date() } });
    const revoked = await revokeUserSessions(tx, userId);
    await recordAudit(tx, actor, {
      action: "user.password_reset",
      entityType: "user",
      entityId: userId,
      summary: `Senha de ${target.name} redefinida por administrador`,
      metadata: { revokedSessions: revoked },
    });
  });
}

export async function revokeSessionsOf(actor: Actor, userId: string, options: { exceptSessionId?: string } = {}): Promise<number> {
  if (userId !== actor.id) assertCan(actor, "users:manage");
  return db.$transaction(async (tx) => {
    const target = await tx.user.count({ where: { id: userId, organizationId: actor.organizationId } });
    if (!target) throw errors.notFound("Usuário");
    const revoked = await revokeUserSessions(tx, userId, options);
    await recordAudit(tx, actor, {
      action: "user.sessions_revoked",
      entityType: "user",
      entityId: userId,
      summary: `${revoked} sessão(ões) encerrada(s)`,
      metadata: { revoked },
    });
    return revoked;
  });
}

/** Troca da própria senha: exige a senha atual e encerra as demais sessões. */
export async function changeOwnPassword(actor: Actor & { sessionId: string }, input: unknown): Promise<void> {
  const data = ownPasswordChangeSchema.parse(input);
  const user = await db.user.findUnique({ where: { id: actor.id }, select: { passwordHash: true } });
  if (!user || !(await verifyPassword(user.passwordHash, data.currentPassword))) {
    throw errors.validation({ currentPassword: ["Senha atual incorreta."] }, "Senha atual incorreta.");
  }
  if (data.password === data.currentPassword) {
    throw errors.validation({ password: ["A nova senha precisa ser diferente da atual."] });
  }
  const passwordHash = await hashPassword(data.password);
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.id },
      data: { passwordHash, passwordChangedAt: new Date(), mustChangePassword: false },
    });
    const revoked = await revokeUserSessions(tx, actor.id, { exceptSessionId: actor.sessionId });
    await recordAudit(tx, actor, {
      action: "user.password_changed",
      entityType: "user",
      entityId: actor.id,
      summary: "Senha alterada pelo próprio usuário",
      metadata: { revokedOtherSessions: revoked },
    });
  });
}

// -----------------------------------------------------------------------------
// Funções (perfis de acesso)
// -----------------------------------------------------------------------------

function slugifyRoleKey(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return `custom_${base || "funcao"}`;
}

async function permissionIds(client: DbClient, keys: string[]): Promise<string[]> {
  const valid = [...new Set(keys)].filter(isPermissionKey);
  if (valid.length !== new Set(keys).size) throw errors.validation({ permissions: ["Permissão inválida."] });
  const rows = await client.permission.findMany({ where: { key: { in: valid } }, select: { id: true } });
  return rows.map((row) => row.id);
}

export async function createRole(actor: Actor, input: unknown): Promise<{ id: string }> {
  assertCan(actor, "roles:manage");
  const data = roleSchema.parse(input);
  return db.$transaction(async (tx) => {
    let key = slugifyRoleKey(data.name);
    for (let attempt = 2; await tx.role.findUnique({ where: { key }, select: { id: true } }); attempt += 1) {
      key = `${slugifyRoleKey(data.name)}_${attempt}`;
    }
    const ids = await permissionIds(tx, data.permissions);
    const role = await tx.role.create({
      data: {
        key,
        name: data.name,
        description: data.description,
        isSystem: false,
        permissions: { create: ids.map((permissionId) => ({ permissionId })) },
      },
      select: { id: true },
    });
    await recordAudit(tx, actor, {
      action: "role.created",
      entityType: "role",
      entityId: role.id,
      summary: `Função ${data.name} criada`,
      metadata: { permissions: data.permissions },
    });
    return role;
  });
}

export async function updateRole(actor: Actor, roleId: string, input: unknown): Promise<void> {
  assertCan(actor, "roles:manage");
  const data = roleSchema.parse(input);
  await db.$transaction(async (tx) => {
    const role = await tx.role.findUnique({
      where: { id: roleId },
      include: { permissions: { include: { permission: { select: { key: true } } } } },
    });
    if (!role) throw errors.notFound("Função", true);
    if (role.key === SUPERADMIN_ROLE_KEY) {
      throw errors.businessRule("A função de superadministrador possui acesso irrestrito e não pode ser alterada.");
    }
    const before = role.permissions.map(({ permission }) => permission.key).sort();
    const ids = await permissionIds(tx, data.permissions);
    await tx.rolePermission.deleteMany({ where: { roleId } });
    if (ids.length > 0) await tx.rolePermission.createMany({ data: ids.map((permissionId) => ({ roleId, permissionId })) });
    // Funções de sistema mantêm o nome padrão; apenas a descrição e as permissões mudam.
    await tx.role.update({
      where: { id: roleId },
      data: { name: role.isSystem ? role.name : data.name, description: data.description },
    });
    const after = [...new Set(data.permissions)].sort();
    await recordAudit(tx, actor, {
      action: "role.updated",
      entityType: "role",
      entityId: roleId,
      summary: `Função ${role.name} atualizada`,
      changes: {
        ...(role.isSystem || role.name === data.name ? {} : { name: { from: role.name, to: data.name } }),
        permissions: {
          from: before.filter((key) => !after.includes(key)).map((key) => `-${key}`),
          to: after.filter((key) => !before.includes(key)).map((key) => `+${key}`),
        },
      },
    });
  });
}

export async function deleteRole(actor: Actor, roleId: string): Promise<void> {
  assertCan(actor, "roles:manage");
  await db.$transaction(async (tx) => {
    const role = await tx.role.findUnique({ where: { id: roleId }, include: { _count: { select: { users: true } } } });
    if (!role) throw errors.notFound("Função", true);
    if (role.isSystem) throw errors.businessRule("Funções padrão do sistema não podem ser excluídas.");
    if (role._count.users > 0) throw errors.businessRule("Remova a função dos usuários antes de excluí-la.");
    await tx.role.delete({ where: { id: roleId } });
    await recordAudit(tx, actor, {
      action: "role.deleted",
      entityType: "role",
      entityId: roleId,
      summary: `Função ${role.name} excluída`,
    });
  });
}
