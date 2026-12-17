import { EMOJIS, TONES, TREATMENTS, type AgentConfig } from "@/features/org-agents/config";

/**
 * Monta o contexto (instruções de sistema) que a agente da empresa usará quando um
 * provedor de IA for conectado: base de conhecimento da empresa + configuração da agente.
 * Função pura — hoje serve para a prévia na interface e para testes.
 */
export type AgentContextInput = {
  organizationName: string;
  agent: { displayName: string; purpose: string | null; baseName: string; baseArea: string };
  config: AgentConfig;
  knowledge: { title: string; content: string }[];
};

export const MAX_CONTEXT_CHARS = 24_000;

export function buildAgentContext(input: AgentContextInput): string {
  const { config } = input;
  const sections: string[] = [];
  sections.push(
    `Você é ${input.agent.displayName}, agente de atendimento da empresa ${input.organizationName}` +
      ` (baseada na agente ${input.agent.baseName} — ${input.agent.baseArea}).` +
      (input.agent.purpose ? ` Função: ${input.agent.purpose}.` : ""),
  );

  const style = [
    config.tone && `Tom de voz: ${TONES[config.tone]}.`,
    config.treatment && `Trate o cliente por: ${TREATMENTS[config.treatment]}.`,
    config.emojis && `Emojis: ${EMOJIS[config.emojis]}.`,
    config.greeting && `Saudação inicial: "${config.greeting}"`,
    config.signature && `Assine como: ${config.signature}`,
  ].filter(Boolean);
  if (style.length) sections.push(`## Estilo\n${style.join("\n")}`);

  const service = [
    config.businessHours && `Horário de atendimento: ${config.businessHours}`,
    config.outOfHoursMessage && `Fora do horário, responda: "${config.outOfHoursMessage}"`,
    config.escalationContact && `Quando não souber ou o cliente pedir uma pessoa, encaminhe para: ${config.escalationContact}`,
  ].filter(Boolean);
  if (service.length) sections.push(`## Atendimento\n${service.join("\n")}`);

  if (config.restrictions.length) {
    sections.push(`## Nunca faça\n${config.restrictions.map((item) => `- ${item}`).join("\n")}`);
  }
  if (config.faq.length) {
    sections.push(`## Perguntas frequentes\n${config.faq.map((item) => `P: ${item.question}\nR: ${item.answer}`).join("\n\n")}`);
  }
  if (config.customInstructions) sections.push(`## Instruções da empresa\n${config.customInstructions}`);
  if (input.knowledge.length) {
    sections.push(
      `## Base de conhecimento da empresa\n${input.knowledge.map((entry) => `### ${entry.title}\n${entry.content}`).join("\n\n")}`,
    );
  }
  sections.push(
    "## Regras gerais\n- Responda somente com base nas informações acima; se não souber, diga que vai verificar e encaminhe.\n" +
      "- Não invente preços, prazos ou políticas.\n- Não peça nem repita dados pessoais sensíveis sem necessidade (LGPD).",
  );

  const text = sections.join("\n\n");
  return text.length > MAX_CONTEXT_CHARS ? `${text.slice(0, MAX_CONTEXT_CHARS - 1)}…` : text;
}
