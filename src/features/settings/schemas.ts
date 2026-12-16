import { z } from "zod";
import { optionalDocument, optionalEmail, optionalPhone, optionalText, requiredText } from "@/lib/validation";

/** Perfil institucional da empresa (setting `company.profile`). */
export const companyProfileSchema = z.object({
  name: requiredText(120),
  legalName: optionalText(200),
  document: optionalDocument("CNPJ"),
  email: optionalEmail,
  phone: optionalPhone,
  website: z
    .string()
    .trim()
    .max(200, "Use no máximo 200 caracteres.")
    .refine((value) => value === "" || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value), "Informe um endereço iniciado por http:// ou https://.")
    .transform((value) => (value === "" ? null : value)),
});

export type CompanyProfileInput = z.input<typeof companyProfileSchema>;
export type CompanyProfile = z.output<typeof companyProfileSchema>;

/** Itens simples de catálogo do CRM: origens de lead e segmentos. */
export const catalogItemSchema = z.object({
  name: requiredText(80),
  description: optionalText(300),
  active: z.boolean().default(true),
});

export type CatalogItemInput = z.input<typeof catalogItemSchema>;
export const CATALOG_KINDS = ["leadSource", "segment"] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];

export const STAGE_COLORS = ["slate", "blue", "indigo", "violet", "amber", "orange", "green", "red", "teal"] as const;
export type StageColor = (typeof STAGE_COLORS)[number];

export const stageSchema = z.object({
  name: requiredText(80),
  kind: z.enum(["OPEN", "WON", "LOST"], { error: "Tipo inválido." }),
  probability: z.coerce
    .number({ error: "Informe um número." })
    .int("Use um número inteiro.")
    .min(0, "Mínimo 0%.")
    .max(100, "Máximo 100%."),
  color: z.enum(STAGE_COLORS).nullable().default(null),
  active: z.boolean().default(true),
});

export type StageInput = z.input<typeof stageSchema>;
