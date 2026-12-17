import { describe, expect, it } from "vitest";
import { organizationSchema } from "@/features/organizations/schemas";

const base = { name: "Empresa Teste Ltda", tradeName: "", document: "", email: "", phone: "" };

describe("organizationSchema · edições grátis por mês", () => {
  it("campo vazio usa a regra geral da plataforma (null), não zero", () => {
    expect(organizationSchema.parse({ ...base, freeEditsPerMonth: "" }).freeEditsPerMonth).toBeNull();
    expect(organizationSchema.parse(base).freeEditsPerMonth).toBeNull();
  });

  it("aceita um número, inclusive zero explícito", () => {
    expect(organizationSchema.parse({ ...base, freeEditsPerMonth: "15" }).freeEditsPerMonth).toBe(15);
    expect(organizationSchema.parse({ ...base, freeEditsPerMonth: "0" }).freeEditsPerMonth).toBe(0);
  });

  it("recusa valores fora do intervalo", () => {
    expect(organizationSchema.safeParse({ ...base, freeEditsPerMonth: "-1" }).success).toBe(false);
    expect(organizationSchema.safeParse({ ...base, freeEditsPerMonth: "abc" }).success).toBe(false);
  });
});
