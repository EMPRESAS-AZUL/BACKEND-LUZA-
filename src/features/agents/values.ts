import { AgentCompany, AgentStatus } from "@/generated/prisma/enums";

/** Valores aceitos nos filtros do catálogo de agentes (rótulos de exibição ficam no frontend). */
export const AGENT_STATUS_VALUES = Object.values(AgentStatus);
export const AGENT_COMPANY_VALUES = Object.values(AgentCompany);
