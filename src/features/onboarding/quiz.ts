import { z } from "zod";
import type { AgentConfig } from "@/features/org-agents/config";

/**
 * Quiz do primeiro acesso da empresa cliente. As respostas viram a base de conhecimento
 * da empresa ("LLM próprio") e o ponto de partida da configuração das agentes.
 * Isomórfico: a interface é montada a partir desta definição e o servidor valida com ela.
 */

export const QUIZ_VERSION = 1;

type Option = { value: string; label: string };

export type QuizField =
  | { key: string; type: "text"; label: string; hint?: string; required?: boolean; max: number; placeholder?: string }
  | { key: string; type: "textarea"; label: string; hint?: string; required?: boolean; max: number; placeholder?: string }
  | { key: string; type: "select"; label: string; hint?: string; required?: boolean; options: Option[] }
  | { key: string; type: "multiselect"; label: string; hint?: string; required?: boolean; options: Option[] }
  | { key: string; type: "consent"; label: string; hint?: string; required: true };

export type QuizStep = { id: string; title: string; description: string; fields: QuizField[] };

const opts = (...labels: string[]): Option[] => labels.map((label) => ({ value: label, label }));

export const QUIZ_STEPS: QuizStep[] = [
  {
    id: "empresa",
    title: "Sua empresa",
    description: "O básico para as agentes apresentarem sua empresa do jeito certo.",
    fields: [
      { key: "tradeName", type: "text", label: "Nome que os clientes conhecem", required: true, max: 120 },
      {
        key: "segment",
        type: "select",
        label: "Ramo de atuação",
        required: true,
        options: opts(
          "Comércio / varejo",
          "Alimentação",
          "Beleza e estética",
          "Saúde",
          "Educação",
          "Serviços profissionais",
          "Construção e reformas",
          "Imobiliário",
          "Automotivo",
          "Tecnologia",
          "Indústria",
          "Outro",
        ),
      },
      { key: "teamSize", type: "select", label: "Tamanho da equipe", required: true, options: opts("Só eu", "2 a 5", "6 a 10", "11 a 50", "Mais de 50") },
      { key: "location", type: "text", label: "Cidade e estado (ou região que atende)", required: true, max: 160, placeholder: "Ex.: Campinas/SP e região" },
      {
        key: "description",
        type: "textarea",
        label: "Em poucas palavras, o que sua empresa faz?",
        required: true,
        max: 1000,
      },
    ],
  },
  {
    id: "oferta",
    title: "Produtos e clientes",
    description: "O que você vende e para quem. As agentes usam isso para responder e qualificar.",
    fields: [
      {
        key: "offerings",
        type: "textarea",
        label: "Principais produtos ou serviços",
        hint: "Um por linha. Inclua preço ou faixa só se a agente puder informar.",
        required: true,
        max: 3000,
      },
      { key: "differentials", type: "textarea", label: "Diferenciais (por que escolher vocês?)", max: 1000 },
      { key: "audience", type: "textarea", label: "Quem são seus clientes?", hint: "Perfil, região, necessidades.", required: true, max: 1000 },
    ],
  },
  {
    id: "atendimento",
    title: "Atendimento",
    description: "Como e quando sua empresa atende.",
    fields: [
      {
        key: "channels",
        type: "multiselect",
        label: "Canais de atendimento",
        required: true,
        options: opts("WhatsApp", "Instagram", "Telefone", "E-mail", "Site", "Loja física"),
      },
      { key: "businessHours", type: "text", label: "Horário de atendimento", required: true, max: 200, placeholder: "Ex.: seg a sex, 8h às 18h; sáb, 8h às 12h" },
      {
        key: "humanContact",
        type: "text",
        label: "Quem assume quando a agente não souber responder?",
        hint: "Nome e forma de contato (ex.: Ana, (11) 99999-0000).",
        required: true,
        max: 200,
      },
    ],
  },
  {
    id: "voz",
    title: "Jeito de falar",
    description: "O tom que combina com a sua marca.",
    fields: [
      {
        key: "tone",
        type: "select",
        label: "Tom de voz",
        required: true,
        options: [
          { value: "formal", label: "Formal" },
          { value: "profissional", label: "Profissional e próximo" },
          { value: "descontraido", label: "Descontraído" },
          { value: "tecnico", label: "Técnico" },
        ],
      },
      {
        key: "treatment",
        type: "select",
        label: "Como tratar o cliente",
        required: true,
        options: [
          { value: "voce", label: "Você" },
          { value: "senhor", label: "O senhor / a senhora" },
        ],
      },
      {
        key: "emojis",
        type: "select",
        label: "Emojis",
        required: true,
        options: [
          { value: "nao", label: "Não usar" },
          { value: "moderado", label: "Com moderação" },
          { value: "sim", label: "Usar à vontade" },
        ],
      },
      { key: "greeting", type: "text", label: "Como gostaria que a agente cumprimentasse?", max: 300, placeholder: "Ex.: Olá! Aqui é da Padaria Bom Dia, como posso ajudar?" },
    ],
  },
  {
    id: "objetivos",
    title: "O que a IA deve fazer",
    description: "Objetivos e as dúvidas mais comuns dos seus clientes.",
    fields: [
      {
        key: "goals",
        type: "multiselect",
        label: "Objetivos das agentes",
        required: true,
        options: opts(
          "Responder dúvidas",
          "Qualificar interessados",
          "Agendar horários",
          "Enviar orçamentos",
          "Cobrança",
          "Pós-venda e suporte",
          "Recuperar clientes inativos",
        ),
      },
      {
        key: "faq",
        type: "textarea",
        label: "Perguntas que seus clientes mais fazem (com a resposta)",
        hint: "Uma por linha, no formato: Pergunta? Resposta.",
        max: 4000,
      },
    ],
  },
  {
    id: "limites",
    title: "Limites e políticas",
    description: "O que a agente não pode fazer e as regras que precisa seguir.",
    fields: [
      {
        key: "restrictions",
        type: "textarea",
        label: "O que a agente nunca deve fazer ou falar?",
        hint: "Uma por linha. Ex.: não dar desconto; não falar de concorrentes.",
        max: 2000,
      },
      { key: "policies", type: "textarea", label: "Políticas (pagamento, entrega, trocas, cancelamento)", max: 3000 },
      {
        key: "consent",
        type: "consent",
        label: "Autorizo o uso destas informações para configurar as agentes da minha empresa.",
        hint: "Não inclua dados pessoais de clientes (CPF, endereços, telefones de terceiros). Você pode editar tudo depois em IA > Base de conhecimento.",
        required: true,
      },
    ],
  },
];

export type QuizAnswers = Record<string, string | string[] | boolean>;

function fieldSchema(field: QuizField): z.ZodType {
  switch (field.type) {
    case "text":
    case "textarea": {
      const base = z.string().trim().max(field.max, `Use no máximo ${field.max} caracteres.`);
      return field.required ? base.min(2, "Campo obrigatório.") : base.optional().default("");
    }
    case "select": {
      const values = field.options.map((option) => option.value) as [string, ...string[]];
      return field.required ? z.enum(values, { message: "Escolha uma opção." }) : z.enum(values).optional();
    }
    case "multiselect": {
      const values = field.options.map((option) => option.value) as [string, ...string[]];
      const base = z.array(z.enum(values)).max(values.length);
      return field.required ? base.min(1, "Escolha ao menos uma opção.") : base.default([]);
    }
    case "consent":
      return z.literal(true, { message: "É preciso autorizar para concluir." });
  }
}

export function stepSchema(step: QuizStep) {
  return z.object(Object.fromEntries(step.fields.map((field) => [field.key, fieldSchema(field)])));
}

export function findStep(stepId: string): QuizStep | undefined {
  return QUIZ_STEPS.find((step) => step.id === stepId);
}

/** Valida todas as respostas; devolve o primeiro passo com problema ou as respostas limpas. */
export function validateAllAnswers(
  answers: QuizAnswers,
): { ok: true; answers: QuizAnswers } | { ok: false; stepId: string; fieldErrors: Record<string, string[]> } {
  const clean: QuizAnswers = {};
  for (const step of QUIZ_STEPS) {
    const result = stepSchema(step).safeParse(answers);
    if (!result.success) {
      return { ok: false, stepId: step.id, fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]> };
    }
    Object.assign(clean, result.data);
  }
  return { ok: true, answers: clean };
}

// -----------------------------------------------------------------------------
// Respostas → base de conhecimento e configuração inicial das agentes
// -----------------------------------------------------------------------------

export type KnowledgeDraft = {
  sourceKey: string;
  kind: "COMPANY" | "PRODUCTS" | "AUDIENCE" | "SERVICE" | "TONE" | "GOALS" | "FAQ" | "POLICIES" | "RESTRICTIONS" | "CONTACT";
  title: string;
  content: string;
};

const str = (answers: QuizAnswers, key: string) => {
  const value = answers[key];
  return typeof value === "string" ? value.trim() : "";
};
const list = (answers: QuizAnswers, key: string) => {
  const value = answers[key];
  return Array.isArray(value) ? value : [];
};
const label = (key: string, value: string) => {
  for (const step of QUIZ_STEPS) {
    const field = step.fields.find((candidate) => candidate.key === key);
    if (field && "options" in field) return field.options.find((option) => option.value === value)?.label ?? value;
  }
  return value;
};
const lines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter(Boolean);

export function knowledgeFromAnswers(answers: QuizAnswers): KnowledgeDraft[] {
  const drafts: KnowledgeDraft[] = [];
  const push = (draft: KnowledgeDraft) => {
    if (draft.content.trim()) drafts.push(draft);
  };

  push({
    sourceKey: "onboarding:company",
    kind: "COMPANY",
    title: "Sobre a empresa",
    content: [
      str(answers, "tradeName") && `Nome: ${str(answers, "tradeName")}`,
      str(answers, "segment") && `Ramo: ${str(answers, "segment")}`,
      str(answers, "teamSize") && `Equipe: ${str(answers, "teamSize")}`,
      str(answers, "location") && `Localização / área atendida: ${str(answers, "location")}`,
      str(answers, "description"),
    ]
      .filter(Boolean)
      .join("\n"),
  });
  push({
    sourceKey: "onboarding:products",
    kind: "PRODUCTS",
    title: "Produtos e serviços",
    content: [str(answers, "offerings"), str(answers, "differentials") && `Diferenciais: ${str(answers, "differentials")}`]
      .filter(Boolean)
      .join("\n\n"),
  });
  push({ sourceKey: "onboarding:audience", kind: "AUDIENCE", title: "Público", content: str(answers, "audience") });
  push({
    sourceKey: "onboarding:service",
    kind: "SERVICE",
    title: "Atendimento",
    content: [
      list(answers, "channels").length ? `Canais: ${list(answers, "channels").join(", ")}` : "",
      str(answers, "businessHours") && `Horário: ${str(answers, "businessHours")}`,
    ]
      .filter(Boolean)
      .join("\n"),
  });
  push({ sourceKey: "onboarding:contact", kind: "CONTACT", title: "Quem assume o atendimento", content: str(answers, "humanContact") });
  push({
    sourceKey: "onboarding:tone",
    kind: "TONE",
    title: "Tom de voz",
    content: [
      str(answers, "tone") && `Tom: ${label("tone", str(answers, "tone"))}`,
      str(answers, "treatment") && `Tratamento: ${label("treatment", str(answers, "treatment"))}`,
      str(answers, "emojis") && `Emojis: ${label("emojis", str(answers, "emojis"))}`,
      str(answers, "greeting") && `Saudação: ${str(answers, "greeting")}`,
    ]
      .filter(Boolean)
      .join("\n"),
  });
  push({
    sourceKey: "onboarding:goals",
    kind: "GOALS",
    title: "Objetivos",
    content: list(answers, "goals").map((goal) => `- ${goal}`).join("\n"),
  });
  push({ sourceKey: "onboarding:faq", kind: "FAQ", title: "Perguntas frequentes", content: str(answers, "faq") });
  push({ sourceKey: "onboarding:policies", kind: "POLICIES", title: "Políticas", content: str(answers, "policies") });
  push({
    sourceKey: "onboarding:restrictions",
    kind: "RESTRICTIONS",
    title: "O que a agente nunca deve fazer",
    content: lines(str(answers, "restrictions")).map((line) => `- ${line}`).join("\n"),
  });
  return drafts;
}

/** Quebra "Pergunta? Resposta." em pares. Linhas sem "?" são ignoradas. */
export function parseFaqLines(value: string): { question: string; answer: string }[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const index = line.indexOf("?");
      if (index < 0) return [];
      const question = line.slice(0, index + 1).replace(/^[-•*\d.)\s]+/, "").trim();
      const answer = line.slice(index + 1).replace(/^[\s:–—-]+/, "").trim();
      return question.length >= 3 && answer ? [{ question: question.slice(0, 200), answer: answer.slice(0, 600) }] : [];
    });
}

/** Preenche só os campos vazios da configuração de uma agente com as respostas do quiz. */
export function agentDefaultsFromAnswers(
  answers: QuizAnswers,
  current: AgentConfig,
  newId: () => string,
): AgentConfig {
  const tone = str(answers, "tone");
  const treatment = str(answers, "treatment");
  const emojis = str(answers, "emojis");
  const faq = current.faq.length
    ? current.faq
    : parseFaqLines(str(answers, "faq"))
        .slice(0, 30)
        .map((item) => ({ id: newId(), ...item }));
  const restrictions = current.restrictions.length
    ? current.restrictions
    : lines(str(answers, "restrictions"))
        .slice(0, 20)
        .map((line) => line.slice(0, 200));
  return {
    ...current,
    tone: current.tone ?? ((["formal", "profissional", "descontraido", "tecnico"] as const).find((value) => value === tone) ?? null),
    treatment: current.treatment ?? ((["voce", "senhor"] as const).find((value) => value === treatment) ?? null),
    emojis: current.emojis ?? ((["nao", "moderado", "sim"] as const).find((value) => value === emojis) ?? null),
    greeting: current.greeting ?? (str(answers, "greeting").slice(0, 300) || null),
    businessHours: current.businessHours ?? (str(answers, "businessHours").slice(0, 200) || null),
    escalationContact: current.escalationContact ?? (str(answers, "humanContact").slice(0, 200) || null),
    faq,
    restrictions,
  };
}
