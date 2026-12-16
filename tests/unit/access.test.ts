import { describe, expect, it } from "vitest";
import { sanitizeForAudit, diffChanges } from "@/core/audit/audit-diff";
import { AppError } from "@/core/errors/app-error";
import { assertCan, can, canAny, isWithinScope, ownershipScope, type AccessSubject } from "@/core/permissions/access";
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLES,
  isPermissionKey,
  resolveRolePermissions,
  type PermissionKey,
} from "@/core/permissions/catalog";

function subject(permissions: PermissionKey[], isSuperAdmin = false): AccessSubject {
  return { id: "user-1", permissions, isSuperAdmin };
}

function roleSubject(roleKey: string): AccessSubject {
  const role = DEFAULT_ROLES[roleKey];
  if (!role) throw new Error(`Função ${roleKey} não existe`);
  return subject(resolveRolePermissions(role));
}

describe("RBAC", () => {
  it("concede apenas permissões atribuídas", () => {
    const user = subject(["leads:read"]);
    expect(can(user, "leads:read")).toBe(true);
    expect(can(user, "leads:delete")).toBe(false);
    expect(canAny(user, ["leads:delete", "leads:read"])).toBe(true);
    expect(can(null, "leads:read")).toBe(false);
  });

  it("superadministrador tem acesso implícito a qualquer permissão", () => {
    expect(can(subject([], true), "roles:manage")).toBe(true);
  });

  it("assertCan lança FORBIDDEN", () => {
    expect(() => assertCan(subject([]), "leads:read")).toThrow(AppError);
    try {
      assertCan(subject([]), "leads:read");
    } catch (error) {
      expect((error as AppError).code).toBe("FORBIDDEN");
    }
  });

  it("todas as permissões das funções padrão existem no catálogo", () => {
    for (const role of Object.values(DEFAULT_ROLES)) {
      for (const key of resolveRolePermissions(role)) expect(isPermissionKey(key)).toBe(true);
    }
    expect(resolveRolePermissions(DEFAULT_ROLES.admin!)).toHaveLength(ALL_PERMISSION_KEYS.length);
  });

  it("Comercial opera o CRM, mas não exclui, não atribui e não vê registros de outros", () => {
    const sales = roleSubject("sales");
    expect(can(sales, "leads:create")).toBe(true);
    expect(can(sales, "leads:convert")).toBe(true);
    expect(can(sales, "leads:delete")).toBe(false);
    expect(can(sales, "leads:assign")).toBe(false);
    expect(can(sales, "clients:delete")).toBe(false);
    expect(ownershipScope(sales, "leads")).toEqual({ userId: "user-1" });
    expect(ownershipScope(sales, "deals")).toEqual({ userId: "user-1" });
  });

  it("Gestor comercial vê todos os registros do CRM", () => {
    const manager = roleSubject("sales_manager");
    expect(ownershipScope(manager, "leads")).toBeNull();
    expect(ownershipScope(manager, "deals")).toBeNull();
    expect(ownershipScope(manager, "activities")).toBeNull();
    expect(can(manager, "users:manage")).toBe(false);
  });

  it("Financeiro, Operacional, Suporte e Técnico não acessam leads", () => {
    for (const key of ["finance", "operations", "support", "technical"]) {
      expect(can(roleSubject(key), "leads:read")).toBe(false);
      expect(can(roleSubject(key), "clients:read")).toBe(true);
    }
  });
});

describe("escopo de propriedade", () => {
  const scope = { userId: "user-1" };

  it("permite registros sob responsabilidade ou criados pelo usuário", () => {
    expect(isWithinScope(scope, { ownerId: "user-1", createdById: "other" })).toBe(true);
    expect(isWithinScope(scope, { ownerId: null, createdById: "user-1" })).toBe(true);
    expect(isWithinScope(scope, { ownerId: "other", createdById: "other" })).toBe(false);
  });

  it("escopo nulo (view_all) permite tudo", () => {
    expect(isWithinScope(null, { ownerId: "other", createdById: "other" })).toBe(true);
  });
});

describe("auditoria", () => {
  it("remove campos sensíveis recursivamente", () => {
    const result = sanitizeForAudit({
      name: "Ana",
      passwordHash: "$argon2id$...",
      nested: { apiKey: "sk-123", token: "abc", visible: 1 },
      list: [{ secret: "x" }],
    });
    expect(result).toEqual({
      name: "Ana",
      passwordHash: "[REDACTED]",
      nested: { apiKey: "[REDACTED]", token: "[REDACTED]", visible: 1 },
      list: [{ secret: "[REDACTED]" }],
    });
  });

  it("calcula apenas os campos alterados, serializando datas", () => {
    const before = { name: "Ana", value: 10, dueAt: new Date("2026-01-01T00:00:00Z"), notes: null as string | null };
    const changes = diffChanges(before, {
      name: "Ana",
      value: 20,
      dueAt: new Date("2026-02-01T00:00:00Z"),
      notes: null,
    });
    expect(changes).toEqual({
      value: { from: 10, to: 20 },
      dueAt: { from: "2026-01-01T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" },
    });
    expect(diffChanges(before, { name: "Ana" })).toBeNull();
  });
});
