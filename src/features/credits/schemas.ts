import { z } from "zod";

export const creditPackageSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(80),
  credits: z.coerce.number().int().min(1, "Mínimo de 1 crédito.").max(1_000_000),
  /** Preço em reais (ex.: 49,90). */
  price: z
    .string()
    .trim()
    .regex(/^\d{1,7}([.,]\d{1,2})?$/, "Use o formato 49,90.")
    .transform((value) => Math.round(Number(value.replace(",", ".")) * 100)),
  active: z.boolean().default(true),
});

export const grantCreditsSchema = z.object({
  amount: z.coerce.number().int().min(-1_000_000).max(1_000_000).refine((value) => value !== 0, "Informe uma quantidade diferente de zero."),
  description: z.string().trim().min(3, "Descreva o motivo.").max(300),
});

export const orderDecisionSchema = z.object({
  note: z.string().trim().max(300).optional().default(""),
});
