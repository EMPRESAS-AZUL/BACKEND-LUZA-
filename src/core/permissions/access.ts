import { errors } from "@/core/errors/app-error";
import type { PermissionKey } from "./catalog";

/**
 * Sujeito de uma verificação de acesso: o usuário autenticado (ou um ator de teste/sistema).
 */
export type AccessSubject = {
  id: string;
  permissions: readonly PermissionKey[];
  isSuperAdmin: boolean;
};

export function can(subject: AccessSubject | null | undefined, permission: PermissionKey): boolean {
  if (!subject) return false;
  return subject.isSuperAdmin || subject.permissions.includes(permission);
}

export function canAny(subject: AccessSubject | null | undefined, permissions: readonly PermissionKey[]): boolean {
  return permissions.some((permission) => can(subject, permission));
}

/** Lança FORBIDDEN quando o sujeito não possui a permissão. */
export function assertCan(subject: AccessSubject, permission: PermissionKey): void {
  if (!can(subject, permission)) {
    throw errors.forbidden();
  }
}

/** Recursos cujos registros pertencem a um responsável (verificação de propriedade). */
export type OwnedResource = "leads" | "deals" | "activities";

const VIEW_ALL_PERMISSION: Record<OwnedResource, PermissionKey> = {
  leads: "leads:view_all",
  deals: "deals:view_all",
  activities: "activities:view_all",
};

/**
 * Escopo de propriedade aplicado às consultas.
 * - `null`: o sujeito acessa registros de todos os responsáveis.
 * - `{ userId }`: apenas registros sob sua responsabilidade ou criados por ele.
 */
export type OwnershipScope = { userId: string } | null;

export function ownershipScope(subject: AccessSubject, resource: OwnedResource): OwnershipScope {
  return can(subject, VIEW_ALL_PERMISSION[resource]) ? null : { userId: subject.id };
}

/** Verifica se um registro está dentro do escopo de propriedade do sujeito. */
export function isWithinScope(
  scope: OwnershipScope,
  record: { ownerId: string | null; createdById: string },
): boolean {
  if (scope === null) return true;
  return record.ownerId === scope.userId || record.createdById === scope.userId;
}
