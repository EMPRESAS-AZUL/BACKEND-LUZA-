import { z } from "zod";
import { TICKET_CATEGORY_VALUES, TICKET_PRIORITY_VALUES, TICKET_STATUS_VALUES } from "./labels";

const enumOf = <T extends string>(values: T[]) => z.enum(values as [T, ...T[]]);

export const ticketCreateSchema = z.object({
  subject: z.string().trim().min(4, "Descreva o assunto.").max(200),
  description: z.string().trim().min(10, "Conte um pouco mais (mínimo de 10 caracteres).").max(8000),
  category: enumOf(TICKET_CATEGORY_VALUES),
  priority: enumOf(TICKET_PRIORITY_VALUES).default("MEDIUM"),
  agentId: z.union([z.uuid(), z.literal("")]).optional().transform((value) => value || null),
});

export const ticketReplySchema = z.object({
  body: z.string().trim().min(1, "Escreva a mensagem.").max(8000),
  internal: z.boolean().default(false),
});

export const ticketUpdateSchema = z.object({
  status: enumOf(TICKET_STATUS_VALUES),
  priority: enumOf(TICKET_PRIORITY_VALUES),
  assigneeId: z.union([z.uuid(), z.literal("")]).optional().transform((value) => value || null),
});
