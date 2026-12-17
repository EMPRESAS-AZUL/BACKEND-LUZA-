import "server-only";
import { db } from "@/core/database/client";
import type { TenantScope } from "@/core/database/tenant";
import { isCustomerRole } from "@/core/permissions/catalog";
import { PAGE_SIZE } from "@/lib/search-params";
import type { UserStatus } from "@/generated/prisma/enums";

export type UserListFilters = { q?: string; status?: UserStatus; roleId?: string; page: number };

/** Usuários da empresa do escopo (na tela Equipe: a equipe interna). */
export async function listUsers(scope: TenantScope, filters: UserListFilters) {
  const where = {
    organizationId: scope.organizationId,
    deletedAt: null,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.roleId ? { roles: { some: { roleId: filters.roleId } } } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" as const } },
            { email: { contains: filters.q, mode: "insensitive" as const } },
            { jobTitle: { contains: filters.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: [{ status: "asc" }, { name: "asc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        status: true,
        lastLoginAt: true,
        department: { select: { name: true } },
        roles: { select: { role: { select: { id: true, key: true, name: true } } } },
      },
    }),
    db.user.count({ where }),
  ]);
  return { items, total };
}

export async function getUserDetail(scope: TenantScope, id: string) {
  return db.user.findFirst({
    where: { id, organizationId: scope.organizationId, deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      jobTitle: true,
      phone: true,
      status: true,
      departmentId: true,
      lastLoginAt: true,
      passwordChangedAt: true,
      createdAt: true,
      department: { select: { name: true } },
      roles: { select: { role: { select: { id: true, key: true, name: true } } } },
    },
  });
}

/**
 * Sessões ativas de um usuário (dispositivo, IP, horários). São dados pessoais: a página só
 * as consulta para o próprio usuário ou para quem administra usuários.
 */
export async function listActiveSessions(userId: string) {
  return db.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, userAgent: true, ipAddress: true },
  });
}

/** Funções atribuíveis: internas (equipe Azul) ou de cliente. */
export async function listRoleOptions(audience: "internal" | "customer" = "internal") {
  const roles = await db.role.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    select: { id: true, key: true, name: true, description: true },
  });
  return roles.filter((role) => isCustomerRole(role.key) === (audience === "customer"));
}

export async function listDepartmentOptions() {
  return db.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}

/** Colaboradores ativos que podem ser responsáveis por registros (seletores de responsável). */
export async function listAssignableUsers(scope: TenantScope) {
  return db.user.findMany({
    where: { organizationId: scope.organizationId, status: "ACTIVE", deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function listRoles() {
  return db.role.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      isSystem: true,
      _count: { select: { users: true, permissions: true } },
    },
  });
}

export async function getRoleDetail(id: string) {
  return db.role.findUnique({
    where: { id },
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      isSystem: true,
      permissions: { select: { permission: { select: { key: true } } } },
      users: {
        where: { user: { deletedAt: null } },
        select: { user: { select: { id: true, name: true, status: true } } },
        orderBy: { user: { name: "asc" } },
      },
    },
  });
}
