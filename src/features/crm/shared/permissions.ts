import type { PermissionKey } from "@/core/permissions/catalog";

/** Qualquer leitura do CRM (para listas auxiliares compartilhadas pelas telas, como responsáveis). */
export const CRM_READ_PERMISSIONS: readonly PermissionKey[] = ["leads:read", "clients:read", "deals:read", "activities:read"];
