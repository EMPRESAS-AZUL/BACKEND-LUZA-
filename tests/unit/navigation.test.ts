import { describe, expect, it } from "vitest";
import { sanitizeNextPath } from "@/core/auth/current-user";
import { formatCode, formatCurrency, formatDateOnly, toDateTimeInputValue } from "@/lib/format";
import { buildHref, enumParam, isUuid, pageParam, stringParam, uuidParam } from "@/lib/search-params";

describe("redirecionamento após login", () => {
  it("aceita apenas caminhos internos", () => {
    expect(sanitizeNextPath("/crm/leads?status=NEW")).toBe("/crm/leads?status=NEW");
    expect(sanitizeNextPath("https://malicioso.example")).toBe("/");
    expect(sanitizeNextPath("//malicioso.example")).toBe("/");
    expect(sanitizeNextPath("/\\malicioso.example")).toBe("/");
    expect(sanitizeNextPath("/login?next=/x")).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");
  });
});

describe("parâmetros de URL", () => {
  it("lê texto, página, enum e UUID com segurança", () => {
    const params = {
      q: "  Ana  ",
      pagina: "3",
      status: "NEW",
      id: "01a280a0-27fb-725a-979b-e159d1bcb086",
    };
    expect(stringParam(params, "q")).toBe("Ana");
    expect(pageParam(params)).toBe(3);
    expect(pageParam({ pagina: "-1" })).toBe(1);
    expect(pageParam({ pagina: "abc" })).toBe(1);
    expect(enumParam(params, "status", ["NEW", "QUALIFIED"] as const)).toBe("NEW");
    expect(enumParam({ status: "DROP TABLE" }, "status", ["NEW"] as const)).toBeUndefined();
    expect(uuidParam(params, "id")).toBe(params.id);
    expect(uuidParam({ id: "1 OR 1=1" }, "id")).toBeUndefined();
    expect(isUuid("nao-e-uuid")).toBe(false);
  });

  it("monta links preservando filtros e removendo vazios", () => {
    expect(buildHref("/crm/leads", { q: "ana", pagina: "2" }, { pagina: undefined, status: "NEW" })).toBe(
      "/crm/leads?q=ana&status=NEW",
    );
    expect(buildHref("/crm/leads", {}, {})).toBe("/crm/leads");
  });
});

describe("formatação pt-BR", () => {
  it("formata códigos e moeda", () => {
    expect(formatCode("LD", 42)).toBe("LD-000042");
    expect(formatCurrency(1234.5).replace(/\s/g, " ")).toBe("R$ 1.234,50");
    expect(formatCurrency("15000")).toContain("15.000,00");
    expect(formatCurrency(null)).toBe("—");
  });

  it("datas sem horário não mudam de dia por causa do fuso", () => {
    expect(formatDateOnly(new Date("2026-12-16T00:00:00.000Z"))).toBe("16/12/2026");
  });

  it("converte para datetime-local no fuso de São Paulo", () => {
    expect(toDateTimeInputValue(new Date("2026-12-16T12:30:00.000Z"))).toBe("2026-12-16T09:30");
  });
});
