import type { BadgeTone } from "@/components/ui/badge";
import type {
  ActivityStatus,
  ActivityType,
  ClientStatus,
  DealStatus,
  LeadStatus,
  PersonType,
} from "@/generated/prisma/enums";

/** Rótulos e tons de exibição dos enums do CRM (isomórfico). */

export const LEAD_STATUS: Record<LeadStatus, { label: string; tone: BadgeTone }> = {
  NEW: { label: "Novo", tone: "info" },
  IN_CONTACT: { label: "Em contato", tone: "gold" },
  QUALIFIED: { label: "Qualificado", tone: "success" },
  UNQUALIFIED: { label: "Não qualificado", tone: "neutral" },
  CONVERTED: { label: "Convertido", tone: "success" },
  DISCARDED: { label: "Descartado", tone: "danger" },
};

/** Status que o usuário pode definir manualmente (conversão tem fluxo próprio). */
export const LEAD_EDITABLE_STATUSES = ["NEW", "IN_CONTACT", "QUALIFIED", "UNQUALIFIED", "DISCARDED"] as const;
export const LEAD_OPEN_STATUSES: LeadStatus[] = ["NEW", "IN_CONTACT", "QUALIFIED"];

export const CLIENT_STATUS: Record<ClientStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: "Ativo", tone: "success" },
  INACTIVE: { label: "Inativo", tone: "neutral" },
};

export const PERSON_TYPE: Record<PersonType, { label: string; short: string }> = {
  INDIVIDUAL: { label: "Pessoa física", short: "PF" },
  COMPANY: { label: "Pessoa jurídica", short: "PJ" },
};

export const DEAL_STATUS: Record<DealStatus, { label: string; tone: BadgeTone }> = {
  OPEN: { label: "Em andamento", tone: "info" },
  WON: { label: "Ganha", tone: "success" },
  LOST: { label: "Perdida", tone: "danger" },
};

export const ACTIVITY_TYPE: Record<ActivityType, { label: string }> = {
  CALL: { label: "Ligação" },
  MEETING: { label: "Reunião" },
  EMAIL: { label: "E-mail" },
  FOLLOW_UP: { label: "Follow-up" },
  CALLBACK: { label: "Retorno" },
  TASK: { label: "Tarefa" },
};

export const ACTIVITY_STATUS: Record<ActivityStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Pendente", tone: "warning" },
  DONE: { label: "Concluída", tone: "success" },
  CANCELED: { label: "Cancelada", tone: "neutral" },
};

export function enumOptions<K extends string>(record: Record<K, { label: string }>, keys?: readonly K[]) {
  return (keys ?? (Object.keys(record) as K[])).map((value) => ({ value, label: record[value].label }));
}
