import { LeadStatus } from "@/generated/prisma/enums";

/** Todos os status de Lead (filtros da API). Rótulos de exibição ficam no frontend. */
export const LEAD_STATUS_VALUES = Object.values(LeadStatus);

/** Status que o usuário pode definir manualmente (conversão tem fluxo próprio). */
export const LEAD_EDITABLE_STATUSES = ["NEW", "IN_CONTACT", "QUALIFIED", "UNQUALIFIED", "DISCARDED"] as const;
