import { z } from "zod";
import { optionalDateTimeLocal, optionalText, optionalUuid, requiredText } from "@/lib/validation";

export const ACTIVITY_TYPES = ["CALL", "MEETING", "EMAIL", "FOLLOW_UP", "CALLBACK", "TASK"] as const;

const activityFields = {
  type: z.enum(ACTIVITY_TYPES, { error: "Selecione o tipo." }),
  subject: requiredText(200),
  description: optionalText(5000),
  /** Data e hora no fuso de Brasília. */
  dueAt: optionalDateTimeLocal,
  ownerId: optionalUuid,
};

/** Atividade opcionalmente vinculada a um lead, cliente e/ou oportunidade. */
export const activityCreateSchema = z.object({
  ...activityFields,
  leadId: optionalUuid,
  clientId: optionalUuid,
  dealId: optionalUuid,
});

export const activityUpdateSchema = z.object(activityFields);

export type ActivityCreateInput = z.input<typeof activityCreateSchema>;
export type ActivityUpdateInput = z.input<typeof activityUpdateSchema>;

export const activityStatusSchema = z.enum(["PENDING", "DONE", "CANCELED"]);

export const noteSchema = z
  .object({
    body: requiredText(5000),
    leadId: optionalUuid,
    clientId: optionalUuid,
    dealId: optionalUuid,
  })
  .refine((data) => Boolean(data.leadId || data.clientId || data.dealId), {
    path: ["body"],
    message: "A anotação precisa estar vinculada a um registro.",
  });

export type NoteInput = z.input<typeof noteSchema>;
