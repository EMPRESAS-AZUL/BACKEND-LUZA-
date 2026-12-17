import type { BadgeTone } from "@/components/ui/badge";
import type { AgentCompany, AgentStatus, AgentSyncStatus } from "@/generated/prisma/enums";

export const AGENT_STATUS: Record<AgentStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: "Ativa", tone: "success" },
  SETUP_PENDING: { label: "Configuração pendente", tone: "warning" },
  RULES_ONLY: { label: "Só regra", tone: "neutral" },
  DISCONTINUED: { label: "Descontinuada", tone: "neutral" },
  UNKNOWN: { label: "Situação não reconhecida", tone: "warning" },
};

export const AGENT_STATUS_VALUES = Object.keys(AGENT_STATUS) as AgentStatus[];

export const AGENT_COMPANY: Record<AgentCompany, string> = {
  AZUL360: "Azul360",
  CREDITO360: "Crédito 360",
  BOTH: "Azul360 e Crédito 360",
};

export const AGENT_COMPANY_VALUES = Object.keys(AGENT_COMPANY) as AgentCompany[];

export const AGENT_SYNC_STATUS: Record<AgentSyncStatus, { label: string; tone: BadgeTone }> = {
  RUNNING: { label: "Em andamento", tone: "info" },
  SUCCEEDED: { label: "Concluída", tone: "success" },
  FAILED: { label: "Falhou", tone: "danger" },
};

/** Rótulos dos campos importados (histórico de versões). */
export const AGENT_FIELD_LABEL: Record<string, string> = {
  name: "Nome",
  area: "Setor",
  company: "Empresa",
  headerLine: "Cabeçalho",
  whereActs: "Onde atua",
  summary: "O que faz",
  humanOwner: "Dono humano",
  status: "Status",
  statusNote: "Situação no cofre",
  activeRules: "Regras ativas",
  handoffs: "Assuntos recebidos",
  sourcePath: "Ficha no cofre",
  sourceUpdatedAt: "Ficha atualizada em",
  removedFromSourceAt: "Fora do cofre",
};
