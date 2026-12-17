/**
 * Prazos de atendimento (SLA) dos chamados, em horas corridas a partir da abertura.
 * Ponto de partida — ajuste aqui quando o contrato de suporte definir outros valores.
 */
export const SLA_HOURS = {
  URGENT: { firstResponse: 1, resolution: 8 },
  HIGH: { firstResponse: 4, resolution: 24 },
  MEDIUM: { firstResponse: 8, resolution: 72 },
  LOW: { firstResponse: 24, resolution: 120 },
} as const;

export type TicketPriorityKey = keyof typeof SLA_HOURS;

export function slaDeadlines(priority: TicketPriorityKey, openedAt: Date) {
  const hours = SLA_HOURS[priority];
  return {
    firstResponseDueAt: new Date(openedAt.getTime() + hours.firstResponse * 3_600_000),
    resolutionDueAt: new Date(openedAt.getTime() + hours.resolution * 3_600_000),
  };
}

export type SlaState = "ok" | "due_soon" | "breached" | "met";

/** Situação de um prazo: cumprido, estourado, vencendo (menos de 25% do tempo restante) ou em dia. */
export function slaState(input: { dueAt: Date; doneAt: Date | null; startedAt: Date; now?: Date }): SlaState {
  const now = input.now ?? new Date();
  if (input.doneAt) return input.doneAt <= input.dueAt ? "met" : "breached";
  if (now > input.dueAt) return "breached";
  const total = input.dueAt.getTime() - input.startedAt.getTime();
  const left = input.dueAt.getTime() - now.getTime();
  return total > 0 && left / total < 0.25 ? "due_soon" : "ok";
}
