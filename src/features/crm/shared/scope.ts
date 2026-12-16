import type { OwnershipScope } from "@/core/permissions/access";

/**
 * Filtro Prisma para o escopo de propriedade: sem permissão "view_all", o
 * usuário só acessa registros sob sua responsabilidade ou criados por ele.
 */
export function ownedWhere(scope: OwnershipScope): { OR?: ({ ownerId: string } | { createdById: string })[] } {
  return scope ? { OR: [{ ownerId: scope.userId }, { createdById: scope.userId }] } : {};
}
