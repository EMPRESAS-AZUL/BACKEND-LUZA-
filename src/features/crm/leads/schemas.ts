import { z } from "zod";
import {
  moneyField,
  optionalDocument,
  optionalEmail,
  optionalPhone,
  optionalText,
  optionalUuid,
  requiredText,
  requiredUuid,
} from "@/lib/validation";
import { LEAD_EDITABLE_STATUSES } from "../shared/values";

export const leadSchema = z.object({
  name: requiredText(160),
  companyName: optionalText(200),
  document: optionalDocument("ANY"),
  email: optionalEmail,
  phone: optionalPhone,
  whatsapp: optionalPhone,
  sourceId: optionalUuid,
  segmentId: optionalUuid,
  interest: optionalText(2000),
  ownerId: optionalUuid,
  status: z.enum(LEAD_EDITABLE_STATUSES, { error: "Status inválido." }).default("NEW"),
  notes: optionalText(5000),
});

export type LeadInput = z.input<typeof leadSchema>;

export const discardLeadSchema = z.object({
  reason: requiredText(500),
});

export const assignLeadSchema = z.object({
  ownerId: requiredUuid,
});

/**
 * Conversão de lead em cliente: cria um cliente novo (PF/PJ) ou vincula a um existente
 * e, opcionalmente, abre uma oportunidade no pipeline padrão.
 */
export const convertLeadSchema = z
  .object({
    mode: z.enum(["new", "existing"]),
    clientId: optionalUuid,
    type: z.enum(["INDIVIDUAL", "COMPANY"]).default("COMPANY"),
    clientName: z.string().trim().max(200, "Use no máximo 200 caracteres.").optional().default(""),
    tradeName: optionalText(200),
    document: optionalDocument("ANY"),
    createDeal: z.boolean().default(false),
    dealTitle: z.string().trim().max(200, "Use no máximo 200 caracteres.").optional().default(""),
    dealValue: moneyField,
    dealStageId: optionalUuid,
  })
  .superRefine((data, ctx) => {
    if (data.mode === "existing" && !data.clientId) {
      ctx.addIssue({ code: "custom", path: ["clientId"], message: "Selecione o cliente." });
    }
    if (data.mode === "new") {
      if (!data.clientName) ctx.addIssue({ code: "custom", path: ["clientName"], message: "Campo obrigatório." });
      if (data.document) {
        const expected = data.type === "INDIVIDUAL" ? 11 : 14;
        if (data.document.length !== expected) {
          ctx.addIssue({
            code: "custom",
            path: ["document"],
            message: data.type === "INDIVIDUAL" ? "Para pessoa física, informe um CPF." : "Para pessoa jurídica, informe um CNPJ.",
          });
        }
      }
    }
    if (data.createDeal && !data.dealTitle) {
      ctx.addIssue({ code: "custom", path: ["dealTitle"], message: "Informe o título da oportunidade." });
    }
  });

export type ConvertLeadInput = z.input<typeof convertLeadSchema>;
