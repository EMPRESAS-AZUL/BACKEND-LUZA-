/**
 * Contratos (interfaces) para conectar os agentes de IA existentes à LuzIA.
 *
 * Regras do projeto:
 * - A LuzIA não executa agentes, não cria mecanismo de IA e não fala com fornecedor de IA.
 * - Nenhuma integração fictícia: um contrato sem adaptador real fica "não conectado".
 * - Credenciais (quando existirem) ficam no servidor, criptografadas com APP_ENCRYPTION_KEY.
 *
 * Os agentes rodam hoje fora da LuzIA (WhatsApp/UAZAPI, Claude e o sistema Métricas).
 * Estes contratos definem o que a LuzIA vai LER desses sistemas quando houver autorização.
 */

import type { VaultAgentRecord } from "../vault-parser";

/** Catálogo de agentes (quem é quem). Implementado: leitura do cofre local. */
export interface AgentRegistrySource {
  readonly key: string;
  listAgents(): Promise<VaultAgentRecord[]>;
}

/** Situação operacional de uma agente no sistema em que ela roda (ex.: tabela agentes_whatsapp do Métricas). */
export type AgentRuntimeState = {
  agentSlug: string;
  /** Canal ligado no sistema de origem. */
  channelActive: boolean;
  /** Última mensagem respondida, quando o sistema de origem informar. */
  lastActivityAt: Date | null;
};

/** Leitura do estado de execução das agentes. Ainda sem adaptador (não conectado). */
export interface AgentRuntimeSource {
  readonly key: string;
  getStates(): Promise<AgentRuntimeState[]>;
}

/** Resumo das regras de uma agente, sem o texto (o texto cita clientes). */
export type AgentRulesSummary = { agentSlug: string; active: number; inactive: number; updatedAt: Date | null };

/** Leitura da contagem de regras (ex.: tabela agentes_regras do Métricas). Ainda sem adaptador. */
export interface AgentRulesSource {
  readonly key: string;
  getSummaries(): Promise<AgentRulesSummary[]>;
}

export type IntegrationStatus = "connected" | "not_configured" | "not_connected";

export type IntegrationPoint = {
  key: string;
  label: string;
  description: string;
  /** Sistema de origem dos dados. */
  provider: string;
  /** Contrato que um adaptador precisa implementar. */
  contract: "AgentRegistrySource" | "AgentRuntimeSource" | "AgentRulesSource";
  /** O que a LuzIA faz com a integração (sempre leitura nesta fase). */
  access: "Somente leitura";
  /** O que falta para conectar. */
  requirements: string[];
};

/**
 * Pontos de integração previstos. O status de cada um é calculado no servidor
 * (`integration-status.ts`) a partir da configuração real, nunca fixado aqui.
 */
export const INTEGRATION_POINTS: IntegrationPoint[] = [
  {
    key: "vault",
    label: "Cofre de conhecimento (cerebro-obsidian)",
    description:
      "Fichas, mapa oficial e contagem de regras das agentes. É de onde vem o catálogo. A LuzIA só lê a pasta agentes/; o texto das regras não é importado.",
    provider: "Repositório cerebro-obsidian (pasta local)",
    contract: "AgentRegistrySource",
    access: "Somente leitura",
    requirements: ["Clone local do cofre", "AGENTS_VAULT_PATH no arquivo .env"],
  },
  {
    key: "metricas-runtime",
    label: "Estado das agentes no Métricas",
    description:
      "Canal ligado ou desligado e última atividade de cada agente (tabelas agentes_whatsapp e agentes_mensagens).",
    provider: "Métricas",
    contract: "AgentRuntimeSource",
    access: "Somente leitura",
    requirements: [
      "Autorização do Allan (regra do cofre: mudanças e acessos às agentes passam pelo \"autorizo\")",
      "Credencial de leitura do banco do Métricas, guardada criptografada no servidor",
      "Adaptador que implemente AgentRuntimeSource",
    ],
  },
  {
    key: "metricas-rules",
    label: "Regras das agentes no Métricas",
    description: "Contagem de regras ativas e inativas por agente (tabela agentes_regras), sem o texto das regras.",
    provider: "Métricas",
    contract: "AgentRulesSource",
    access: "Somente leitura",
    requirements: [
      "Autorização do Allan",
      "Credencial de leitura do banco do Métricas, guardada criptografada no servidor",
      "Adaptador que implemente AgentRulesSource",
    ],
  },
];
