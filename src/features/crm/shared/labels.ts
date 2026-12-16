import type { BadgeTone } from "@/components/ui/badge";
import type {
  ActivityStatus,
  ActivityType,
  ClientStatus,
  DealStatus,
  LeadStatus,
  PersonType,
  StageKind,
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

export const STAGE_KIND: Record<StageKind, { label: string; tone: BadgeTone }> = {
  OPEN: { label: "Em andamento", tone: "neutral" },
  WON: { label: "Ganho", tone: "success" },
  LOST: { label: "Perdido", tone: "danger" },
};

/**
 * Cor de identificação de cada etapa (apenas um marcador visual ao lado do nome; nunca o único
 * meio de distinguir etapas). Classes literais para o Tailwind detectá-las.
 */
export const STAGE_COLOR_CLASS: Record<string, { dot: string; label: string }> = {
  slate: { dot: "bg-slate-400", label: "Cinza" },
  blue: { dot: "bg-blue-500", label: "Azul" },
  indigo: { dot: "bg-indigo-500", label: "Índigo" },
  violet: { dot: "bg-violet-500", label: "Violeta" },
  amber: { dot: "bg-amber-500", label: "Âmbar" },
  orange: { dot: "bg-orange-500", label: "Laranja" },
  green: { dot: "bg-green-600", label: "Verde" },
  red: { dot: "bg-red-600", label: "Vermelho" },
  teal: { dot: "bg-teal-500", label: "Turquesa" },
};

export function stageDotClass(color: string | null | undefined): string {
  return (color && STAGE_COLOR_CLASS[color]?.dot) || "bg-ink-3";
}
