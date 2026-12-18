import { describe, expect, it } from "vitest";
import { applyTenantScope } from "@/core/database/tenant";
import { can } from "@/core/permissions/access";
import { CUSTOMER_PERMISSION_KEYS, DEFAULT_ROLES, resolveRolePermissions } from "@/core/permissions/catalog";
import { DEFAULT_AI_EDIT_POLICY, monthStartBrt, quoteEdit } from "@/features/credits/policy";
import { validateAllAnswers } from "@/features/onboarding/quiz";
import { EMPTY_AGENT_CONFIG, applyAgentEdit, editTier, suggestEditFromText } from "@/features/org-agents/config";
import { slaDeadlines, slaState } from "@/features/support/sla";

const ORG = "01940000-0000-7000-8000-0000000000aa";

describe("escopo por empresa (scopedDb)", () => {
  it("acrescenta a empresa em leituras, alterações, exclusões e criações", () => {
    expect(applyTenantScope("findMany", { where: { name: "x" } }, ORG)).toEqual({ where: { name: "x", organizationId: ORG } });
    expect(applyTenantScope("count", undefined, ORG)).toEqual({ where: { organizationId: ORG } });
    expect(applyTenantScope("create", { data: { name: "x" } }, ORG)).toMatchObject({ data: { name: "x", organizationId: ORG } });
    const update = applyTenantScope("update", { where: { id: "1" }, data: {} }, ORG) as { where: Record<string, unknown> };
    expect(update.where).toMatchObject({ id: "1", organizationId: ORG });
  });

  it("ignora outra empresa vinda de fora: grava e filtra sempre na empresa do usuário", () => {
    expect(applyTenantScope("create", { data: { organizationId: "outra" } }, ORG)).toEqual({ data: { organizationId: ORG } });
    expect(applyTenantScope("findFirst", { where: { organizationId: "outra" } }, ORG)).toEqual({ where: { organizationId: ORG } });
    expect(applyTenantScope("upsert", { where: { id: "1" }, create: { organizationId: "outra" } }, ORG)).toMatchObject({
      where: { id: "1", organizationId: ORG },
      create: { organizationId: ORG },
    });
  });
});

describe("permissões de cliente", () => {
  it("funções de cliente só têm permissões da lista de cliente", () => {
    for (const key of ["customer_owner", "customer_member"]) {
      const permissions = resolveRolePermissions(DEFAULT_ROLES[key]!);
      expect(permissions.every((permission) => CUSTOMER_PERMISSION_KEYS.includes(permission))).toBe(true);
    }
    expect(CUSTOMER_PERMISSION_KEYS).not.toContain("users:read");
    expect(CUSTOMER_PERMISSION_KEYS).not.toContain("platform_orgs:manage");
  });

  it("gestor do cliente usa CRM, agentes, suporte, IA e WhatsApp, e nunca a administração", () => {
    const owner = { id: "u1", permissions: resolveRolePermissions(DEFAULT_ROLES.customer_owner!), isSuperAdmin: false };
    for (const permission of ["dashboard:read", "leads:read", "deals:read", "org_agents:read", "support:read", "ai_chat:use", "whatsapp:read"] as const) {
      expect(can(owner, permission)).toBe(true);
    }
    for (const permission of ["platform_orgs:manage", "platform_credits:manage", "agents:read", "users:read", "audit:read"] as const) {
      expect(can(owner, permission)).toBe(false);
    }
    const admin = { id: "u2", permissions: resolveRolePermissions(DEFAULT_ROLES.admin!), isSuperAdmin: false };
    expect(can(admin, "platform_orgs:manage")).toBe(true);
  });
});

describe("cobrança das edições", () => {
  const policy = DEFAULT_AI_EDIT_POLICY;
  it("básica é grátis até a cota e depois custa; avançada sempre custa", () => {
    expect(quoteEdit({ kind: "BASIC", freeUsedThisMonth: 0, policy })).toMatchObject({ cost: 0, freeRemaining: policy.freeBasicEditsPerMonth - 1 });
    expect(quoteEdit({ kind: "BASIC", freeUsedThisMonth: policy.freeBasicEditsPerMonth, policy })).toMatchObject({ cost: policy.basicEditCost });
    expect(quoteEdit({ kind: "ADVANCED", freeUsedThisMonth: 0, policy }).cost).toBe(policy.advancedEditCost);
    expect(quoteEdit({ kind: "BASIC", freeUsedThisMonth: 3, policy, organizationFreeLimit: 3 }).cost).toBe(policy.basicEditCost);
  });

  it("o mês vira à meia-noite de Brasília", () => {
    expect(monthStartBrt(new Date("2026-12-01T02:59:00Z")).toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(monthStartBrt(new Date("2026-12-01T03:00:00Z")).toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });
});

describe("edições da agente", () => {
  it("aplica edições estruturadas e classifica básicas e avançadas", () => {
    const id = () => "faq1";
    const withFaq = applyAgentEdit(EMPTY_AGENT_CONFIG, { type: "add_faq", question: "Entregam?", answer: "Sim." }, id);
    expect(withFaq.config.faq).toEqual([{ id: "faq1", question: "Entregam?", answer: "Sim." }]);
    expect(applyAgentEdit(withFaq.config, { type: "remove_faq", id: "faq1" }, id).config.faq).toEqual([]);
    expect(editTier({ type: "set_tone" })).toBe("BASIC");
    expect(editTier({ type: "set_custom_instructions" })).toBe("ADVANCED");
  });

  it("sugestão por palavra-chave (sem IA)", () => {
    expect(suggestEditFromText("quero trocar a saudação")).toBe("set_greeting");
    expect(suggestEditFromText("bom dia")).toBeNull();
  });
});

describe("quiz e SLA", () => {
  it("quiz incompleto não valida", () => {
    expect(validateAllAnswers({}).ok).toBe(false);
  });

  it("prazos por prioridade e estado do SLA", () => {
    const opened = new Date("2026-12-17T12:00:00Z");
    const { firstResponseDueAt, resolutionDueAt } = slaDeadlines("URGENT", opened);
    expect(firstResponseDueAt.toISOString()).toBe("2026-12-17T13:00:00.000Z");
    expect(resolutionDueAt.getTime() - opened.getTime()).toBe(8 * 3_600_000);
    expect(slaState({ dueAt: resolutionDueAt, doneAt: null, startedAt: opened, now: new Date("2026-12-17T13:00:00Z") })).toBe("ok");
    expect(slaState({ dueAt: resolutionDueAt, doneAt: null, startedAt: opened, now: new Date("2026-12-17T19:30:00Z") })).toBe("due_soon");
    expect(slaState({ dueAt: resolutionDueAt, doneAt: null, startedAt: opened, now: new Date("2026-12-17T21:00:00Z") })).toBe("breached");
  });
});
