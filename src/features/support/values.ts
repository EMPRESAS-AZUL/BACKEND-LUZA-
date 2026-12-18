import { TicketCategory, TicketPriority, TicketStatus } from "@/generated/prisma/enums";

/** Valores aceitos de chamados (validação e filtros). Rótulos de exibição ficam no frontend. */
export const TICKET_STATUS_VALUES = Object.values(TicketStatus);
export const TICKET_PRIORITY_VALUES = Object.values(TicketPriority);
export const TICKET_CATEGORY_VALUES = Object.values(TicketCategory);
