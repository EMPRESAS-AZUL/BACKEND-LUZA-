import { z } from "zod";
import { isValidDocument, onlyDigits } from "@/lib/br-documents";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

export const customerUserSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(120),
  email: z.email("E-mail inválido.").max(254),
  roleKey: z.enum(["customer_owner", "customer_member"]).default("customer_owner"),
});

export const organizationSchema = z.object({
  name: z.string().trim().min(2, "Informe a razão social ou nome.").max(200),
  tradeName: optionalText(200),
  document: z
    .string()
    .optional()
    .transform((value) => onlyDigits(value) || null)
    .refine((value) => value === null || isValidDocument(value), "CPF ou CNPJ inválido."),
  email: z
    .union([z.email("E-mail inválido.").max(254), z.literal("")])
    .optional()
    .transform((value) => value || null),
  phone: optionalText(32),
  // "" primeiro: com o número primeiro, o coerce transformava o campo vazio em 0 (nenhuma edição grátis).
  freeEditsPerMonth: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(1000)])
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
});

export const organizationCreateSchema = organizationSchema.extend({
  ownerName: customerUserSchema.shape.name,
  ownerEmail: customerUserSchema.shape.email,
});
