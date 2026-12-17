import { z } from "zod";

/**
 * Regra de cobrança das edições de agentes pela aba IA.
 *
 * - Edição BÁSICA: grátis até o limite mensal da empresa; depois custa `basicEditCost`.
 * - Edição AVANÇADA: sempre custa `advancedEditCost`.
 * Os valores ficam em system_settings e são definidos pela equipe Azul em Administração > Créditos.
 */
export const AI_EDIT_POLICY_SETTING_KEY = "ai.edit_policy";

export const aiEditPolicySchema = z.object({
  freeBasicEditsPerMonth: z.coerce.number().int().min(0).max(1000),
  basicEditCost: z.coerce.number().int().min(0).max(1000),
  advancedEditCost: z.coerce.number().int().min(0).max(10000),
});

export type AiEditPolicy = z.infer<typeof aiEditPolicySchema>;

/** Ponto de partida — ajustável pela equipe Azul. */
export const DEFAULT_AI_EDIT_POLICY: AiEditPolicy = {
  freeBasicEditsPerMonth: 10,
  basicEditCost: 1,
  advancedEditCost: 5,
};

export function parseAiEditPolicy(raw: unknown): AiEditPolicy {
  const parsed = aiEditPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_AI_EDIT_POLICY;
}

export type EditQuote = { cost: number; free: boolean; freeLimit: number; freeRemaining: number };

/** Quanto custa a próxima edição, dado o uso grátis do mês. */
export function quoteEdit(input: {
  kind: "BASIC" | "ADVANCED";
  freeUsedThisMonth: number;
  policy: AiEditPolicy;
  organizationFreeLimit?: number | null;
}): EditQuote {
  const freeLimit = input.organizationFreeLimit ?? input.policy.freeBasicEditsPerMonth;
  const freeRemaining = Math.max(0, freeLimit - input.freeUsedThisMonth);
  if (input.kind === "ADVANCED") {
    return { cost: input.policy.advancedEditCost, free: input.policy.advancedEditCost === 0, freeLimit, freeRemaining };
  }
  if (freeRemaining > 0) return { cost: 0, free: true, freeLimit, freeRemaining: freeRemaining - 1 };
  return { cost: input.policy.basicEditCost, free: input.policy.basicEditCost === 0, freeLimit, freeRemaining: 0 };
}

/** Início do mês corrente no fuso de Brasília (UTC−3, sem horário de verão desde 2019). */
export function monthStartBrt(now = new Date()): Date {
  const brt = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), 1, 3, 0, 0));
}

export function formatCredits(value: number): string {
  return `${value.toLocaleString("pt-BR")} crédito${Math.abs(value) === 1 ? "" : "s"}`;
}
