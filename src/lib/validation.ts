import { z } from "zod";
import { isValidCnpj, isValidCpf, onlyDigits } from "./br-documents";

/**
 * Campos reutilizáveis de formulário (isomórficos). A entrada é sempre texto
 * (como vem dos formulários); a saída já vem normalizada para o banco.
 * Os mesmos esquemas validam no navegador e, de forma autoritativa, no servidor.
 */

// Mensagens padrão do Zod em português para qualquer validação sem mensagem própria.
z.config(z.locales.ptBR());

const REQUIRED = "Campo obrigatório.";
const tooLong = (max: number) => `Use no máximo ${max} caracteres.`;

export function requiredText(max: number) {
  return z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(max, tooLong(max));
}

export function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, tooLong(max))
    .optional()
    .transform((value) => (value ? value : null));
}

export const optionalEmail = z
  .string()
  .trim()
  .max(254, tooLong(254))
  .optional()
  .transform((value) => (value ? value.toLowerCase() : null))
  .refine((value) => value === null || z.email().safeParse(value).success, "E-mail inválido.");

/** Telefone brasileiro: armazena somente dígitos (10 a 13, com DDI opcional). */
export const optionalPhone = z
  .string()
  .trim()
  .max(32, tooLong(32))
  .optional()
  .transform((value) => (value ? onlyDigits(value) : null))
  .refine((value) => value === null || (value.length >= 10 && value.length <= 13), "Telefone inválido. Informe DDD e número.");

/** CPF ou CNPJ válido (dígitos verificadores conferidos); armazena somente dígitos. */
export function optionalDocument(kind: "CPF" | "CNPJ" | "ANY" = "ANY") {
  return z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((value) => (value ? onlyDigits(value) : null))
    .superRefine((value, ctx) => {
      if (value === null) return;
      const valid =
        kind === "CPF" ? isValidCpf(value) : kind === "CNPJ" ? isValidCnpj(value) : isValidCpf(value) || isValidCnpj(value);
      if (!valid) {
        ctx.addIssue({
          code: "custom",
          message: kind === "ANY" ? "CPF ou CNPJ inválido." : `${kind} inválido.`,
        });
      }
    });
}

export const optionalUuid = z
  .union([z.uuid("Seleção inválida."), z.literal("")])
  .optional()
  .transform((value) => (value ? value : null));

export const requiredUuid = z.uuid({ error: "Selecione uma opção." });

/**
 * Converte valores monetários digitados em pt-BR ("1.234,56", "15.000") ou com ponto
 * decimal ("1234.5"). Sem vírgula, pontos em grupos de três dígitos são separadores de milhar.
 * Retorna `null` para vazio e `NaN` para formato inválido.
 */
export function parseMoney(value: string): number | null {
  const trimmed = value.trim().replace(/^R\$\s*/i, "");
  if (trimmed === "") return null;
  const normalized = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : /^-?\d{1,3}(\.\d{3})+$/.test(trimmed)
      ? trimmed.replace(/\./g, "")
      : trimmed;
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return Number.NaN;
  return Number(normalized);
}

export const moneyField = z
  .union([z.string(), z.number()])
  .optional()
  .transform((value) => (value === undefined ? 0 : typeof value === "number" ? value : parseMoney(value) ?? 0))
  .refine((value) => Number.isFinite(value), "Valor inválido. Use o formato 1.234,56.")
  .refine((value) => value >= 0, "O valor não pode ser negativo.")
  .refine((value) => value < 1_000_000_000_000, "Valor acima do limite permitido.");

/** Data sem horário ("YYYY-MM-DD") → Date UTC à meia-noite. */
export const optionalDateOnly = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), "Data inválida.")
  .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null))
  .refine((value) => value === null || !Number.isNaN(value.getTime()), "Data inválida.");

/**
 * Data e hora local ("YYYY-MM-DDTHH:mm") interpretada no fuso America/Sao_Paulo
 * (UTC−03:00, sem horário de verão desde 2019).
 */
export const optionalDateTimeLocal = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value), "Data e hora inválidas.")
  .transform((value) => (value ? new Date(`${value}:00-03:00`) : null))
  .refine((value) => value === null || !Number.isNaN(value.getTime()), "Data e hora inválidas.");

export const percentField = z.coerce
  .number({ error: "Informe um número." })
  .int("Use um número inteiro.")
  .min(0, "Mínimo 0.")
  .max(100, "Máximo 100.");

/** URL http(s) opcional (ex.: site da empresa). */
export const optionalUrl = z
  .string()
  .trim()
  .max(300, tooLong(300))
  .optional()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value), "Informe um endereço iniciado por http:// ou https://.");

/** Percentual opcional: vazio significa "usar o padrão". */
export const optionalPercent = z
  .union([z.string(), z.number()])
  .optional()
  .transform((value) => (value === undefined || value === "" ? null : Number(value)))
  .refine((value) => value === null || (Number.isInteger(value) && value >= 0 && value <= 100), "Informe um inteiro entre 0 e 100.");

export const BRAZIL_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;
