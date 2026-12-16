import { describe, expect, it } from "vitest";
import {
  moneyField,
  optionalDateOnly,
  optionalDateTimeLocal,
  optionalDocument,
  optionalEmail,
  optionalPercent,
  optionalPhone,
  optionalText,
  optionalUrl,
  parseMoney,
  requiredText,
} from "@/lib/validation";

describe("parseMoney", () => {
  it("entende o formato brasileiro", () => {
    expect(parseMoney("1.234,56")).toBe(1234.56);
    expect(parseMoney("R$ 15.000,00")).toBe(15000);
    expect(parseMoney("0,5")).toBe(0.5);
  });

  it("trata pontos em grupos de três dígitos como separadores de milhar", () => {
    expect(parseMoney("15.000")).toBe(15000);
    expect(parseMoney("1.234.567")).toBe(1234567);
  });

  it("aceita ponto decimal com até duas casas", () => {
    expect(parseMoney("1234.5")).toBe(1234.5);
    expect(parseMoney("15000.00")).toBe(15000);
  });

  it("retorna null para vazio e NaN para formato inválido", () => {
    expect(parseMoney("  ")).toBeNull();
    expect(parseMoney("abc")).toBeNaN();
    expect(parseMoney("12,345")).toBeNaN();
  });
});

describe("moneyField", () => {
  it("converte e valida", () => {
    expect(moneyField.parse("2.500,90")).toBe(2500.9);
    expect(moneyField.parse(undefined)).toBe(0);
    expect(moneyField.parse("")).toBe(0);
    expect(moneyField.safeParse("dez reais").success).toBe(false);
    expect(moneyField.safeParse("-10").success).toBe(false);
  });
});

describe("campos de texto", () => {
  it("requiredText apara espaços e exige conteúdo", () => {
    expect(requiredText(10).parse("  Ana  ")).toBe("Ana");
    const empty = requiredText(10).safeParse("   ");
    expect(empty.success).toBe(false);
    expect(empty.error?.issues[0]?.message).toBe("Campo obrigatório.");
    expect(requiredText(3).safeParse("abcd").success).toBe(false);
  });

  it("optionalText converte vazio em null", () => {
    expect(optionalText(10).parse("")).toBeNull();
    expect(optionalText(10).parse(undefined)).toBeNull();
    expect(optionalText(10).parse(" x ")).toBe("x");
  });
});

describe("contato", () => {
  it("normaliza e valida e-mail", () => {
    expect(optionalEmail.parse(" Ana@Exemplo.COM ")).toBe("ana@exemplo.com");
    expect(optionalEmail.parse("")).toBeNull();
    expect(optionalEmail.safeParse("ana@").success).toBe(false);
  });

  it("guarda telefone apenas com dígitos e exige DDD", () => {
    expect(optionalPhone.parse("(11) 98765-4321")).toBe("11987654321");
    expect(optionalPhone.safeParse("98765-4321").success).toBe(false);
  });

  it("valida URL http(s)", () => {
    expect(optionalUrl.parse("https://luzia.local")).toBe("https://luzia.local");
    expect(optionalUrl.parse("")).toBeNull();
    expect(optionalUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(optionalUrl.safeParse("luzia.local").success).toBe(false);
  });
});

describe("optionalDocument", () => {
  it("valida conforme o tipo pedido e guarda só dígitos", () => {
    expect(optionalDocument("CNPJ").parse("11.222.333/0001-81")).toBe("11222333000181");
    expect(optionalDocument("CPF").safeParse("11.222.333/0001-81").success).toBe(false);
    expect(optionalDocument("ANY").parse("529.982.247-25")).toBe("52998224725");
    expect(optionalDocument("ANY").parse("")).toBeNull();
    const invalid = optionalDocument("ANY").safeParse("123.456.789-00");
    expect(invalid.error?.issues[0]?.message).toBe("CPF ou CNPJ inválido.");
  });
});

describe("datas", () => {
  it("data sem horário vira meia-noite UTC", () => {
    expect(optionalDateOnly.parse("2026-12-16")?.toISOString()).toBe("2026-12-16T00:00:00.000Z");
    expect(optionalDateOnly.safeParse("16/12/2026").success).toBe(false);
  });

  it("data e hora local são interpretadas em America/Sao_Paulo (UTC−03:00)", () => {
    expect(optionalDateTimeLocal.parse("2026-12-16T09:30")?.toISOString()).toBe("2026-12-16T12:30:00.000Z");
    expect(optionalDateTimeLocal.parse("")).toBeNull();
    expect(optionalDateTimeLocal.safeParse("2026-12-16 09:30").success).toBe(false);
  });
});

describe("optionalPercent", () => {
  it("aceita vazio como padrão e inteiros de 0 a 100", () => {
    expect(optionalPercent.parse("")).toBeNull();
    expect(optionalPercent.parse("60")).toBe(60);
    expect(optionalPercent.safeParse("101").success).toBe(false);
    expect(optionalPercent.safeParse("12.5").success).toBe(false);
  });
});
