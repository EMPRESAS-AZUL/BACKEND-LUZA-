import type { BadgeTone } from "@/components/ui/badge";
import type { AgentEditKind, OrganizationAgentStatus } from "@/generated/prisma/enums";

export const ORG_AGENT_STATUS: Record<OrganizationAgentStatus, { label: string; tone: BadgeTone; description: string }> = {
  SETUP: { label: "Em configuração", tone: "warning", description: "Contratada; ajuste a configuração e ative quando estiver pronta." },
  ACTIVE: { label: "Ativa", tone: "success", description: "Liberada para atender assim que o canal estiver conectado." },
  PAUSED: { label: "Pausada", tone: "neutral", description: "Não atende até ser reativada." },
};

export const EDIT_KIND_LABEL: Record<AgentEditKind, string> = {
  CONTRACT: "Contratação",
  BASIC: "Edição básica",
  ADVANCED: "Edição avançada",
  ADMIN: "Ajuste da plataforma",
};
