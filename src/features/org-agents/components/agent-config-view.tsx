import { EMOJIS, TONES, TREATMENTS, type AgentConfig } from "../config";

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[180px_1fr]">
      <dt className="text-xs font-medium text-ink-3">{label}</dt>
      <dd className="text-sm whitespace-pre-line text-ink">{value || <span className="text-ink-3">Não definido</span>}</dd>
    </div>
  );
}

/** Configuração atual de uma agente contratada (somente leitura). */
export function AgentConfigView({ config }: { config: AgentConfig }) {
  return (
    <dl className="divide-y divide-line">
      <Row label="Tom de voz" value={config.tone ? TONES[config.tone] : null} />
      <Row label="Tratamento" value={config.treatment ? TREATMENTS[config.treatment] : null} />
      <Row label="Emojis" value={config.emojis ? EMOJIS[config.emojis] : null} />
      <Row label="Saudação" value={config.greeting} />
      <Row label="Horário de atendimento" value={config.businessHours} />
      <Row label="Fora do horário" value={config.outOfHoursMessage} />
      <Row label="Quem assume" value={config.escalationContact} />
      <Row label="Assinatura" value={config.signature} />
      <div className="grid gap-1 py-2 sm:grid-cols-[180px_1fr]">
        <dt className="text-xs font-medium text-ink-3">Perguntas frequentes</dt>
        <dd className="text-sm text-ink">
          {config.faq.length === 0 ? (
            <span className="text-ink-3">Nenhuma</span>
          ) : (
            <ul className="flex flex-col gap-2">
              {config.faq.map((item) => (
                <li key={item.id}>
                  <p className="font-medium">{item.question}</p>
                  <p className="text-ink-2">{item.answer}</p>
                </li>
              ))}
            </ul>
          )}
        </dd>
      </div>
      <div className="grid gap-1 py-2 sm:grid-cols-[180px_1fr]">
        <dt className="text-xs font-medium text-ink-3">Restrições</dt>
        <dd className="text-sm text-ink">
          {config.restrictions.length === 0 ? (
            <span className="text-ink-3">Nenhuma</span>
          ) : (
            <ul className="list-disc pl-4">
              {config.restrictions.map((item, index) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          )}
        </dd>
      </div>
      <Row label="Instruções personalizadas" value={config.customInstructions} />
    </dl>
  );
}
