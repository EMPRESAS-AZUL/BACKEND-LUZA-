import type { BadgeTone } from "@/components/ui/badge";
import type { TicketCategory, TicketPriority, TicketStatus } from "@/generated/prisma/enums";
import type { SlaState } from "./sla";

export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: BadgeTone }> = {
  OPEN: { label: "Aberto", tone: "info" },
  IN_PROGRESS: { label: "Em atendimento", tone: "gold" },
  WAITING_CUSTOMER: { label: "Aguardando você", tone: "warning" },
  RESOLVED: { label: "Resolvido", tone: "success" },
  CLOSED: { label: "Encerrado", tone: "neutral" },
};
export const TICKET_STATUS_VALUES = Object.keys(TICKET_STATUS) as TicketStatus[];

export const TICKET_PRIORITY: Record<TicketPriority, { label: string; tone: BadgeTone }> = {
  LOW: { label: "Baixa", tone: "neutral" },
  MEDIUM: { label: "Média", tone: "info" },
  HIGH: { label: "Alta", tone: "warning" },
  URGENT: { label: "Urgente", tone: "danger" },
};
export const TICKET_PRIORITY_VALUES = Object.keys(TICKET_PRIORITY) as TicketPriority[];

export const TICKET_CATEGORY: Record<TicketCategory, string> = {
  AGENT: "Agentes / IA",
  WHATSAPP: "WhatsApp",
  CRM: "CRM",
  CREDITS: "Créditos e cobrança",
  ACCESS: "Acesso e senha",
  OTHER: "Outros",
};
export const TICKET_CATEGORY_VALUES = Object.keys(TICKET_CATEGORY) as TicketCategory[];

export const SLA_STATE: Record<SlaState, { label: string; tone: BadgeTone }> = {
  ok: { label: "No prazo", tone: "success" },
  due_soon: { label: "Vencendo", tone: "warning" },
  breached: { label: "Atrasado", tone: "danger" },
  met: { label: "Cumprido", tone: "success" },
};
