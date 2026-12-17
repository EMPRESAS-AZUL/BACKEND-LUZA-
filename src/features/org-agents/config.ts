import { z } from "zod";

/**
 * Configuração de uma agente contratada, editável pelo cliente na aba IA.
 * Isomórfico: usado no servidor (autoridade) e na interface.
 */

export const TONES = {
  formal: "Formal",
  profissional: "Profissional e próximo",
  descontraido: "Descontraído",
  tecnico: "Técnico",
} as const;
export const TREATMENTS = { voce: "Você", senhor: "O senhor / a senhora" } as const;
export const EMOJIS = { nao: "Não usar", moderado: "Com moderação", sim: "Usar à vontade" } as const;

type Keys<T> = [keyof T & string, ...(keyof T & string)[]];
const keys = <T extends object>(value: T) => Object.keys(value) as Keys<T>;

export const TONE_VALUES = keys(TONES);
export const TREATMENT_VALUES = keys(TREATMENTS);
export const EMOJI_VALUES = keys(EMOJIS);

export const LIMITS = {
  greeting: 300,
  businessHours: 200,
  outOfHoursMessage: 300,
  escalationContact: 200,
  signature: 80,
  faqQuestion: 200,
  faqAnswer: 600,
  faqItems: 30,
  restriction: 200,
  restrictionItems: 20,
  customInstructions: 2000,
} as const;

const faqItemSchema = z.object({
  id: z.string().min(1).max(40),
  question: z.string().max(LIMITS.faqQuestion),
  answer: z.string().max(LIMITS.faqAnswer),
});

export const agentConfigSchema = z.object({
  tone: z.enum(TONE_VALUES).nullable().default(null),
  treatment: z.enum(TREATMENT_VALUES).nullable().default(null),
  emojis: z.enum(EMOJI_VALUES).nullable().default(null),
  greeting: z.string().max(LIMITS.greeting).nullable().default(null),
  businessHours: z.string().max(LIMITS.businessHours).nullable().default(null),
  outOfHoursMessage: z.string().max(LIMITS.outOfHoursMessage).nullable().default(null),
  escalationContact: z.string().max(LIMITS.escalationContact).nullable().default(null),
  signature: z.string().max(LIMITS.signature).nullable().default(null),
  faq: z.array(faqItemSchema).max(LIMITS.faqItems).default([]),
  restrictions: z.array(z.string().max(LIMITS.restriction)).max(LIMITS.restrictionItems).default([]),
  customInstructions: z.string().max(LIMITS.customInstructions).nullable().default(null),
});

export type AgentConfig = z.infer<typeof agentConfigSchema>;
export type FaqItem = z.infer<typeof faqItemSchema>;

export const EMPTY_AGENT_CONFIG: AgentConfig = agentConfigSchema.parse({});

/** Lê a configuração salva; campos inválidos voltam ao padrão em vez de quebrar a tela. */
export function readAgentConfig(raw: unknown): AgentConfig {
  const parsed = agentConfigSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : EMPTY_AGENT_CONFIG;
}

// -----------------------------------------------------------------------------
// Edições
// -----------------------------------------------------------------------------

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min > 0 ? `Informe ${label}.` : undefined)
    .max(max, `Use no máximo ${max} caracteres.`);

export const agentEditSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("set_tone"), value: z.enum(TONE_VALUES) }),
  z.object({ type: z.literal("set_treatment"), value: z.enum(TREATMENT_VALUES) }),
  z.object({ type: z.literal("set_emojis"), value: z.enum(EMOJI_VALUES) }),
  z.object({ type: z.literal("set_greeting"), value: text(3, LIMITS.greeting, "a saudação") }),
  z.object({ type: z.literal("set_business_hours"), value: text(3, LIMITS.businessHours, "o horário") }),
  z.object({ type: z.literal("set_out_of_hours"), value: text(3, LIMITS.outOfHoursMessage, "a mensagem") }),
  z.object({ type: z.literal("set_escalation"), value: text(3, LIMITS.escalationContact, "quem assume o atendimento") }),
  z.object({ type: z.literal("set_signature"), value: text(0, LIMITS.signature, "a assinatura") }),
  z.object({
    type: z.literal("add_faq"),
    question: text(3, LIMITS.faqQuestion, "a pergunta"),
    answer: text(1, LIMITS.faqAnswer, "a resposta"),
  }),
  z.object({ type: z.literal("remove_faq"), id: z.string().min(1).max(40) }),
  z.object({ type: z.literal("add_restriction"), value: text(3, LIMITS.restriction, "a restrição") }),
  z.object({ type: z.literal("remove_restriction"), index: z.coerce.number().int().min(0).max(LIMITS.restrictionItems) }),
  z.object({
    type: z.literal("set_custom_instructions"),
    value: text(0, LIMITS.customInstructions, "as instruções"),
  }),
]);

export type AgentEdit = z.infer<typeof agentEditSchema>;
export type AgentEditType = AgentEdit["type"];
export type EditTier = "BASIC" | "ADVANCED";

export const EDIT_CATALOG: Record<AgentEditType, { label: string; tier: EditTier; description: string }> = {
  set_tone: { label: "Tom de voz", tier: "BASIC", description: "Como a agente fala com os clientes." },
  set_treatment: { label: "Forma de tratamento", tier: "BASIC", description: "Você ou o senhor / a senhora." },
  set_emojis: { label: "Emojis", tier: "BASIC", description: "Se a agente usa emojis nas respostas." },
  set_greeting: { label: "Saudação", tier: "BASIC", description: "Primeira mensagem ao cliente." },
  set_business_hours: { label: "Horário de atendimento", tier: "BASIC", description: "Quando a empresa atende." },
  set_out_of_hours: { label: "Mensagem fora do horário", tier: "BASIC", description: "Resposta enviada fora do expediente." },
  set_escalation: { label: "Quem assume", tier: "BASIC", description: "Pessoa ou contato que assume quando a agente não souber." },
  set_signature: { label: "Assinatura", tier: "BASIC", description: "Como a agente assina (vazio remove)." },
  add_faq: { label: "Adicionar pergunta frequente", tier: "BASIC", description: "Pergunta e resposta que a agente deve usar." },
  remove_faq: { label: "Remover pergunta frequente", tier: "BASIC", description: "Retira uma pergunta da lista." },
  add_restriction: { label: "Adicionar restrição", tier: "BASIC", description: "Algo que a agente nunca deve fazer ou falar." },
  remove_restriction: { label: "Remover restrição", tier: "BASIC", description: "Retira uma restrição da lista." },
  set_custom_instructions: {
    label: "Instruções personalizadas",
    tier: "ADVANCED",
    description: "Texto livre com regras e comportamentos específicos da sua empresa (edição avançada).",
  },
};

export const EDIT_TYPES = Object.keys(EDIT_CATALOG) as AgentEditType[];

export function editTier(edit: Pick<AgentEdit, "type">): EditTier {
  return EDIT_CATALOG[edit.type].tier;
}

function clip(value: string, max = 80): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/**
 * Aplica uma edição (função pura). Lança Error com mensagem amigável quando a edição não se aplica.
 * `newId` gera o id de uma nova pergunta frequente (injetável para testes).
 */
export function applyAgentEdit(
  config: AgentConfig,
  edit: AgentEdit,
  newId: () => string = () => Math.random().toString(36).slice(2, 12),
): { config: AgentConfig; summary: string } {
  const next: AgentConfig = { ...config, faq: [...config.faq], restrictions: [...config.restrictions] };
  switch (edit.type) {
    case "set_tone":
      next.tone = edit.value;
      return { config: next, summary: `Tom de voz: ${TONES[edit.value]}` };
    case "set_treatment":
      next.treatment = edit.value;
      return { config: next, summary: `Tratamento: ${TREATMENTS[edit.value]}` };
    case "set_emojis":
      next.emojis = edit.value;
      return { config: next, summary: `Emojis: ${EMOJIS[edit.value]}` };
    case "set_greeting":
      next.greeting = edit.value;
      return { config: next, summary: `Saudação: “${clip(edit.value)}”` };
    case "set_business_hours":
      next.businessHours = edit.value;
      return { config: next, summary: `Horário de atendimento: ${clip(edit.value)}` };
    case "set_out_of_hours":
      next.outOfHoursMessage = edit.value;
      return { config: next, summary: `Mensagem fora do horário: “${clip(edit.value)}”` };
    case "set_escalation":
      next.escalationContact = edit.value;
      return { config: next, summary: `Quem assume: ${clip(edit.value)}` };
    case "set_signature":
      next.signature = edit.value || null;
      return { config: next, summary: edit.value ? `Assinatura: ${clip(edit.value)}` : "Assinatura removida" };
    case "add_faq":
      if (next.faq.length >= LIMITS.faqItems) throw new Error(`Limite de ${LIMITS.faqItems} perguntas frequentes atingido.`);
      next.faq.push({ id: newId(), question: edit.question, answer: edit.answer });
      return { config: next, summary: `Pergunta frequente adicionada: “${clip(edit.question)}”` };
    case "remove_faq": {
      const item = next.faq.find((faq) => faq.id === edit.id);
      if (!item) throw new Error("Pergunta frequente não encontrada.");
      next.faq = next.faq.filter((faq) => faq.id !== edit.id);
      return { config: next, summary: `Pergunta frequente removida: “${clip(item.question)}”` };
    }
    case "add_restriction":
      if (next.restrictions.length >= LIMITS.restrictionItems) {
        throw new Error(`Limite de ${LIMITS.restrictionItems} restrições atingido.`);
      }
      next.restrictions.push(edit.value);
      return { config: next, summary: `Restrição adicionada: “${clip(edit.value)}”` };
    case "remove_restriction": {
      const item = next.restrictions[edit.index];
      if (item === undefined) throw new Error("Restrição não encontrada.");
      next.restrictions.splice(edit.index, 1);
      return { config: next, summary: `Restrição removida: “${clip(item)}”` };
    }
    case "set_custom_instructions":
      next.customInstructions = edit.value || null;
      return {
        config: next,
        summary: edit.value ? "Instruções personalizadas atualizadas" : "Instruções personalizadas removidas",
      };
  }
}

/**
 * Sugere a edição adequada a partir de uma mensagem livre, por palavras-chave.
 * Não é IA: sem provedor conectado, o chat só aponta a edição correspondente.
 */
const SUGGESTIONS: { type: AgentEditType; words: string[] }[] = [
  { type: "set_out_of_hours", words: ["fora do horário", "fora do horario", "fora do expediente", "fechado"] },
  { type: "set_business_hours", words: ["horário", "horario", "expediente", "abre", "funcionamento"] },
  { type: "set_greeting", words: ["saudação", "saudacao", "boas-vindas", "boas vindas", "primeira mensagem", "cumprimento"] },
  { type: "set_tone", words: ["tom", "formal", "informal", "descontraíd", "descontraid", "jeito de falar"] },
  { type: "set_treatment", words: ["senhor", "senhora", "tratamento", "você", "voce"] },
  { type: "set_emojis", words: ["emoji", "emoticon", "carinha"] },
  { type: "set_escalation", words: ["humano", "atendente", "transferir", "passar para", "responsável", "responsavel"] },
  { type: "set_signature", words: ["assinatura", "assinar"] },
  { type: "add_faq", words: ["pergunta", "dúvida", "duvida", "faq", "responder sobre"] },
  { type: "add_restriction", words: ["nunca", "não pode", "nao pode", "proibid", "não fale", "nao fale", "evitar"] },
  { type: "set_custom_instructions", words: ["instrução", "instrucao", "regra", "comportamento", "personaliz"] },
];

export function suggestEditFromText(message: string): AgentEditType | null {
  const normalized = message.toLowerCase();
  for (const suggestion of SUGGESTIONS) {
    if (suggestion.words.some((word) => normalized.includes(word))) return suggestion.type;
  }
  return null;
}
