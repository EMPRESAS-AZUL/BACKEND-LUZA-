import { z } from "zod";
import { onlyDigits } from "@/lib/br-documents";
import {
  BRAZIL_STATES,
  optionalDocument,
  optionalEmail,
  optionalPhone,
  optionalText,
  optionalUrl,
  optionalUuid,
  requiredText,
} from "@/lib/validation";

export const clientSchema = z
  .object({
    type: z.enum(["INDIVIDUAL", "COMPANY"], { error: "Selecione o tipo." }),
    name: requiredText(200),
    tradeName: optionalText(200),
    document: optionalDocument("ANY"),
    email: optionalEmail,
    phone: optionalPhone,
    whatsapp: optionalPhone,
    website: optionalUrl,
    segmentId: optionalUuid,
    sourceId: optionalUuid,
    ownerId: optionalUuid,
    status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
    notes: optionalText(5000),
  })
  .superRefine((data, ctx) => {
    if (!data.document) return;
    if (data.type === "INDIVIDUAL" && data.document.length !== 11) {
      ctx.addIssue({ code: "custom", path: ["document"], message: "Para pessoa física, informe um CPF." });
    }
    if (data.type === "COMPANY" && data.document.length !== 14) {
      ctx.addIssue({ code: "custom", path: ["document"], message: "Para pessoa jurídica, informe um CNPJ." });
    }
  });

export type ClientInput = z.input<typeof clientSchema>;
export type ClientData = z.output<typeof clientSchema>;

export const contactSchema = z.object({
  name: requiredText(160),
  position: optionalText(120),
  email: optionalEmail,
  phone: optionalPhone,
  whatsapp: optionalPhone,
  isPrimary: z.boolean().default(false),
  isDecisionMaker: z.boolean().default(false),
  notes: optionalText(1000),
});

export type ContactInput = z.input<typeof contactSchema>;

export const addressSchema = z.object({
  label: requiredText(60),
  zipCode: z
    .string({ error: "Campo obrigatório." })
    .trim()
    .transform((value) => onlyDigits(value))
    .refine((value) => value.length === 8, "CEP inválido. Use 8 dígitos."),
  street: requiredText(200),
  number: requiredText(20),
  complement: optionalText(120),
  district: requiredText(120),
  city: requiredText(120),
  state: z.enum(BRAZIL_STATES, { error: "Selecione a UF." }),
  isPrimary: z.boolean().default(false),
});

export type AddressInput = z.input<typeof addressSchema>;
