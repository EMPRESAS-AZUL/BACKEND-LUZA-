import { z } from "zod";
import { moneyField, optionalDateOnly, optionalPercent, optionalText, optionalUuid, requiredText, requiredUuid } from "@/lib/validation";

const dealFields = {
  title: requiredText(200),
  ownerId: optionalUuid,
  productInterest: optionalText(200),
  value: moneyField,
  /** Vazio = probabilidade padrão da etapa. */
  probability: optionalPercent,
  expectedCloseDate: optionalDateOnly,
  description: optionalText(5000),
};

export const dealCreateSchema = z
  .object({
    ...dealFields,
    clientId: optionalUuid,
    leadId: optionalUuid,
    /** Vazio = primeira etapa em andamento do pipeline padrão. */
    stageId: optionalUuid,
  })
  .refine((data) => Boolean(data.clientId || data.leadId), {
    path: ["clientId"],
    message: "Vincule a oportunidade a um cliente ou a um lead.",
  });

export const dealUpdateSchema = z.object(dealFields);

export type DealCreateInput = z.input<typeof dealCreateSchema>;
export type DealCreateData = z.output<typeof dealCreateSchema>;
export type DealUpdateInput = z.input<typeof dealUpdateSchema>;

/**
 * Movimento no Kanban. A posição é calculada no servidor a partir dos cartões vizinhos
 * (`afterId` = cartão acima, `beforeId` = cartão abaixo) na coluna de destino.
 */
export const moveDealSchema = z.object({
  stageId: requiredUuid,
  afterId: z.uuid().nullable().optional(),
  beforeId: z.uuid().nullable().optional(),
  lostReason: optionalText(500),
});

export type MoveDealInput = z.input<typeof moveDealSchema>;
