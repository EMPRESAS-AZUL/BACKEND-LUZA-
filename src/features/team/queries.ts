import "server-only";
import { db } from "@/core/database/client";
import { PAGE_SIZE } from "@/lib/search-params";
import type { UserStatus } from "@/generated/prisma/enums";

export type UserListFilters = { q?: string; status?: UserStatus; roleId?: string; page: number };

export async function listUsers(filters: UserListFilters) {
  const where = {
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

export async function getUserDetail(id: string) {
  return db.user.findFirst({
    where: { id, deletedAt: null },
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

export async function listRoleOptions() {
  return db.role.findMany({ orderBy: [{ isSystem: "desc" }, { name: "asc" }], select: { id: true, key: true, name: true, description: true } });
}

export async function listDepartmentOptions() {
  return db.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}

/** Colaboradores ativos que podem ser responsáveis por registros (seletores de responsável). */
export async function listAssignableUsers() {
  return db.user.findMany({
    where: { status: "ACTIVE", deletedAt: null },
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
