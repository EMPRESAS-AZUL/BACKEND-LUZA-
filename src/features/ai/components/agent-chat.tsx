"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Bot, Coins, Send, Sparkles, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
  EDIT_CATALOG,
  EDIT_TYPES,
  EMOJIS,
  LIMITS,
  TONES,
  TREATMENTS,
  type AgentConfig,
  type AgentEditType,
} from "@/features/org-agents/config";
import { applyChatEditAction, sendChatMessageAction } from "../actions";

export type ChatMessage = { id: string; role: "USER" | "ASSISTANT" | "SYSTEM"; content: string; meta: unknown; createdAt: string };
export type CreditInfo = { balance: number; freeRemaining: number; nextBasicCost: number; advancedCost: number };

const options = (record: Record<string, string>) => Object.entries(record).map(([value, label]) => ({ value, label }));

function costLabel(type: AgentEditType, credits: CreditInfo): { text: string; paid: boolean } {
  if (EDIT_CATALOG[type].tier === "ADVANCED") return { text: `Avançada · ${credits.advancedCost} crédito(s)`, paid: true };
  if (credits.freeRemaining > 0) return { text: `Grátis · restam ${credits.freeRemaining} no mês`, paid: false };
  return { text: credits.nextBasicCost > 0 ? `${credits.nextBasicCost} crédito(s)` : "Grátis", paid: credits.nextBasicCost > 0 };
}

/** Campos de cada edição. Os valores iniciais vêm da configuração atual da agente. */
function EditForm({ type, config, onSubmit, pending }: { type: AgentEditType; config: AgentConfig; onSubmit: (edit: Record<string, unknown>) => void; pending: boolean }) {
  const initial: Record<AgentEditType, Record<string, string>> = {
    set_tone: { value: config.tone ?? "" },
    set_treatment: { value: config.treatment ?? "" },
    set_emojis: { value: config.emojis ?? "" },
    set_greeting: { value: config.greeting ?? "" },
    set_business_hours: { value: config.businessHours ?? "" },
    set_out_of_hours: { value: config.outOfHoursMessage ?? "" },
    set_escalation: { value: config.escalationContact ?? "" },
    set_signature: { value: config.signature ?? "" },
    add_faq: { question: "", answer: "" },
    remove_faq: { id: config.faq[0]?.id ?? "" },
    add_restriction: { value: "" },
    remove_restriction: { index: config.restrictions.length ? "0" : "" },
    set_custom_instructions: { value: config.customInstructions ?? "" },
  };
  const [values, setValues] = useState<Record<string, string>>(initial[type]);
  const set = (key: string) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [key]: event.target.value }));

  const field = () => {
    switch (type) {
      case "set_tone":
        return <NativeSelect options={options(TONES)} placeholder="Selecione…" value={values.value} onChange={set("value")} />;
      case "set_treatment":
        return <NativeSelect options={options(TREATMENTS)} placeholder="Selecione…" value={values.value} onChange={set("value")} />;
      case "set_emojis":
        return <NativeSelect options={options(EMOJIS)} placeholder="Selecione…" value={values.value} onChange={set("value")} />;
      case "add_faq":
        return (
          <div className="flex flex-col gap-2">
            <Input placeholder="Pergunta" maxLength={LIMITS.faqQuestion} value={values.question} onChange={set("question")} />
            <Textarea placeholder="Resposta" rows={3} maxLength={LIMITS.faqAnswer} value={values.answer} onChange={set("answer")} />
          </div>
        );
      case "remove_faq":
        return config.faq.length ? (
          <NativeSelect options={config.faq.map((item) => ({ value: item.id, label: item.question }))} value={values.id} onChange={set("id")} />
        ) : (
          <p className="text-sm text-ink-3">Não há perguntas frequentes cadastradas.</p>
        );
      case "remove_restriction":
        return config.restrictions.length ? (
          <NativeSelect
            options={config.restrictions.map((item, index) => ({ value: String(index), label: item }))}
            value={values.index}
            onChange={set("index")}
          />
        ) : (
          <p className="text-sm text-ink-3">Não há restrições cadastradas.</p>
        );
      case "set_custom_instructions":
      case "set_greeting":
      case "set_out_of_hours":
        return <Textarea rows={type === "set_custom_instructions" ? 6 : 3} value={values.value} onChange={set("value")} />;
      default:
        return <Input value={values.value} onChange={set("value")} />;
    }
  };

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ type, ...values });
      }}
    >
      <FormField label={EDIT_CATALOG[type].label} hint={EDIT_CATALOG[type].description}>
        {() => field()}
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" loading={pending}>
          Aplicar edição
        </Button>
      </div>
    </form>
  );
}

export function AgentChat({
  agents,
  agent,
  messages,
  credits,
  canBuy,
}: {
  agents: { id: string; displayName: string }[];
  agent: { id: string; displayName: string; baseName: string; version: number; config: AgentConfig };
  messages: ChatMessage[];
  credits: CreditInfo;
  canBuy: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [editType, setEditType] = useState<AgentEditType>("set_tone");
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  // Corpo em bloco: nos navegadores novos scrollIntoView devolve uma Promise, que o React tomaria por função de limpeza.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  function send() {
    const value = text.trim();
    if (!value) return;
    startTransition(async () => {
      const result = await sendChatMessageAction(agent.id, value);
      if (!result.ok) return void toast.error(result.error.message);
      setText("");
      if (result.data.suggestion) setEditType(result.data.suggestion as AgentEditType);
      router.refresh();
    });
  }

  function apply(edit: Record<string, unknown>) {
    startTransition(async () => {
      const result = await applyChatEditAction(agent.id, edit);
      if (!result.ok) return void toast.error(result.error.message);
      toast.success(result.data.summary);
      router.refresh();
    });
  }

  const cost = costLabel(editType, credits);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="flex min-h-[560px] flex-col">
        <CardHeader>
          <div className="flex min-w-0 items-center gap-2">
            <Bot className="size-5 text-ink-2" aria-hidden />
            <NativeSelect
              aria-label="Agente"
              className="max-w-64"
              options={agents.map((item) => ({ value: item.id, label: item.displayName }))}
              value={agent.id}
              onChange={(event) => router.push(`/ia?agente=${event.target.value}`)}
            />
            <span className="truncate text-xs text-ink-3">
              {agent.baseName} · v{agent.version}
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3">
          <div className="flex max-h-[460px] flex-1 flex-col gap-3 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="rounded-surface border border-dashed border-line p-4 text-sm text-ink-2">
                Diga o que quer ajustar em <strong>{agent.displayName}</strong> (ex.: “quero mudar a saudação”) ou escolha uma
                edição ao lado. As alterações valem para todos os atendimentos da agente.
              </div>
            ) : null}
            {messages.map((message) => {
              const mine = message.role === "USER";
              const suggestion = (message.meta as { suggestion?: AgentEditType } | null)?.suggestion;
              return (
                <div key={message.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-panel-2 text-ink-2">
                    {mine ? <User className="size-3.5" /> : <Sparkles className="size-3.5" />}
                  </span>
                  <div
                    className={cn(
                      "max-w-[80%] rounded-surface px-3 py-2 text-sm whitespace-pre-line",
                      mine ? "bg-navy text-on-navy" : "border border-line bg-panel-2 text-ink",
                    )}
                  >
                    {message.content}
                    {suggestion && EDIT_CATALOG[suggestion] ? (
                      <button type="button" className="mt-1 block text-xs font-medium underline" onClick={() => setEditType(suggestion)}>
                        Abrir “{EDIT_CATALOG[suggestion].label}”
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            <div ref={bottom} />
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <Input
              aria-label="Mensagem"
              placeholder="Ex.: quero que ela fale de um jeito mais descontraído"
              maxLength={2000}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <Button type="submit" variant="primary" loading={pending} aria-label="Enviar">
              <Send />
            </Button>
          </form>
          <p className="text-xs text-ink-3">
            O provedor de IA ainda não está conectado: por enquanto o chat indica a edição certa a partir de palavras-chave e
            aplica as edições estruturadas ao lado.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Coins className="size-4" aria-hidden /> Créditos
            </CardTitle>
            {canBuy ? (
              <Button asChild size="sm">
                <Link href="/ia/creditos">Comprar</Link>
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-ink-3">Saldo</p>
              <p className="tabular text-xl font-semibold text-ink">{credits.balance}</p>
            </div>
            <div>
              <p className="text-xs text-ink-3">Edições básicas grátis</p>
              <p className="tabular text-xl font-semibold text-ink">{credits.freeRemaining}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Editar a agente</CardTitle>
            <Badge tone={cost.paid ? "gold" : "success"}>{cost.text}</Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <NativeSelect
              aria-label="Tipo de edição"
              options={EDIT_TYPES.map((type) => ({
                value: type,
                label: `${EDIT_CATALOG[type].label}${EDIT_CATALOG[type].tier === "ADVANCED" ? " (avançada)" : ""}`,
              }))}
              value={editType}
              onChange={(event) => setEditType(event.target.value as AgentEditType)}
            />
            {/* key: recomeça o formulário ao trocar a edição ou após aplicar (nova versão). */}
            <EditForm key={`${editType}-${agent.version}`} type={editType} config={agent.config} onSubmit={apply} pending={pending} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
