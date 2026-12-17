import "server-only";

/**
 * Contrato do provedor de IA (modelo de linguagem) do chat e das agentes.
 *
 * Nenhum provedor está conectado: `getAiProvider()` devolve `null` e o chat funciona só
 * com as edições estruturadas. Para conectar, implemente `AiProvider` com a API escolhida,
 * guarde a chave no cofre de segredos/variáveis do servidor (nunca no código nem no navegador)
 * e devolva a instância aqui. O contexto de cada empresa vem de `buildAgentContext`.
 */
export type AiChatMessage = { role: "system" | "user" | "assistant"; content: string };

export interface AiProvider {
  readonly name: string;
  generate(input: { messages: AiChatMessage[]; maxOutputTokens?: number }): Promise<{ text: string }>;
}

export type AiProviderStatus = { connected: false; reason: string } | { connected: true; name: string };

export function getAiProvider(): AiProvider | null {
  return null;
}

export function getAiProviderStatus(): AiProviderStatus {
  const provider = getAiProvider();
  return provider
    ? { connected: true, name: provider.name }
    : { connected: false, reason: "Nenhum provedor de IA foi conectado. O chat aceita apenas as edições estruturadas." };
}
