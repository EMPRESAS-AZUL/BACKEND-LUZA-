import { describe, expect, it } from "vitest";
import {
  documentKind,
  formatDocument,
  formatPhone,
  formatZipCode,
  isValidCnpj,
  isValidCpf,
  isValidDocument,
  onlyDigits,
} from "@/lib/br-documents";

describe("CPF", () => {
  it("aceita CPF válido com ou sem máscara", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
  });

  it("rejeita dígito verificador incorreto, sequências repetidas e tamanho errado", () => {
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("5299822472")).toBe(false);
    expect(isValidCpf("")).toBe(false);
  });
});

describe("CNPJ", () => {
  it("aceita CNPJ válido com ou sem máscara", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
  });

  it("rejeita dígito verificador incorreto e sequências repetidas", () => {
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false);
    expect(isValidCnpj("00.000.000/0000-00")).toBe(false);
    expect(isValidCnpj("1122233300018")).toBe(false);
  });
});

describe("documentos", () => {
  it("identifica o tipo pelo número de dígitos", () => {
    expect(documentKind("529.982.247-25")).toBe("CPF");
    expect(documentKind("11.222.333/0001-81")).toBe("CNPJ");
    expect(documentKind("123")).toBeNull();
    expect(documentKind(null)).toBeNull();
  });

  it("valida CPF ou CNPJ conforme o tipo", () => {
    expect(isValidDocument("52998224725")).toBe(true);
    expect(isValidDocument("11222333000181")).toBe(true);
    expect(isValidDocument("123456")).toBe(false);
  });

  it("aplica máscaras", () => {
    expect(formatDocument("52998224725")).toBe("529.982.247-25");
    expect(formatDocument("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatDocument("abc")).toBe("abc");
    expect(formatZipCode("01310100")).toBe("01310-100");
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
    expect(formatPhone("1133334444")).toBe("(11) 3333-4444");
    expect(formatPhone("5511987654321")).toBe("+55 (11) 98765-4321");
  });

  it("extrai apenas dígitos", () => {
    expect(onlyDigits("(11) 98765-4321")).toBe("11987654321");
    expect(onlyDigits(undefined)).toBe("");
  });
});
