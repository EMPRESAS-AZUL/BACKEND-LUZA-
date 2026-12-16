/**
 * Documentos brasileiros (CPF/CNPJ), CEP e telefone: normalização, validação e máscara.
 * Funções puras e isomórficas (formulários e servidor).
 */

export function onlyDigits(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

function allSameDigits(value: string): boolean {
  return /^(\d)\1+$/.test(value);
}

export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || allSameDigits(cpf)) return false;
  const digits = cpf.split("").map(Number);
  const checkDigit = (length: number): number => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += (digits[index] ?? 0) * (length + 1 - index);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return checkDigit(9) === digits[9] && checkDigit(10) === digits[10];
}

export function isValidCnpj(value: string): boolean {
  const cnpj = onlyDigits(value);
  if (cnpj.length !== 14 || allSameDigits(cnpj)) return false;
  const digits = cnpj.split("").map(Number);
  const checkDigit = (length: number): number => {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((total, weight, index) => total + (digits[index] ?? 0) * weight, 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return checkDigit(12) === digits[12] && checkDigit(13) === digits[13];
}

export type DocumentKind = "CPF" | "CNPJ";

export function documentKind(value: string | null | undefined): DocumentKind | null {
  const digits = onlyDigits(value);
  if (digits.length === 11) return "CPF";
  if (digits.length === 14) return "CNPJ";
  return null;
}

export function isValidDocument(value: string): boolean {
  const kind = documentKind(value);
  if (kind === "CPF") return isValidCpf(value);
  if (kind === "CNPJ") return isValidCnpj(value);
  return false;
}

export function formatDocument(value: string | null | undefined): string {
  const digits = onlyDigits(value);
  if (digits.length === 11) return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  return value ?? "";
}

export function formatZipCode(value: string | null | undefined): string {
  const digits = onlyDigits(value);
  return digits.length === 8 ? digits.replace(/^(\d{5})(\d{3})$/, "$1-$2") : (value ?? "");
}

export function formatPhone(value: string | null | undefined): string {
  const digits = onlyDigits(value);
  if (digits.length === 11) return digits.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  if (digits.length === 10) return digits.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
  if (digits.length === 13 && digits.startsWith("55")) {
    return digits.replace(/^55(\d{2})(\d{5})(\d{4})$/, "+55 ($1) $2-$3");
  }
  return value ?? "";
}

export const BRAZILIAN_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;
