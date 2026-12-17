"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { completeOnboardingAction, saveOnboardingStepAction } from "../actions";
import { QUIZ_STEPS, type QuizAnswers, type QuizField } from "../quiz";

type Errors = Record<string, string[] | undefined>;

function FieldInput({
  field,
  value,
  error,
  onChange,
}: {
  field: QuizField;
  value: QuizAnswers[string] | undefined;
  error?: string;
  onChange: (value: QuizAnswers[string]) => void;
}) {
  if (field.type === "consent") {
    return (
      <div className="flex flex-col gap-1">
        <Checkbox label={field.label} description={field.hint} checked={value === true} onChange={(event) => onChange(event.target.checked)} />
        {error ? <p className="text-xs font-medium text-danger">{error}</p> : null}
      </div>
    );
  }
  if (field.type === "multiselect") {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium text-ink-2">
          {field.label}
          {field.required ? <span className="ml-0.5 text-danger">*</span> : null}
        </legend>
        <div className="flex flex-wrap gap-2">
          {field.options.map((option) => {
            const active = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(active ? selected.filter((item) => item !== option.value) : [...selected, option.value])}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  active ? "border-navy bg-navy text-on-navy" : "border-line bg-panel text-ink-2 hover:bg-panel-2",
                )}
              >
                {active ? <Check className="mr-1 inline size-3.5" aria-hidden /> : null}
                {option.label}
              </button>
            );
          })}
        </div>
        {field.hint ? <p className="text-xs text-ink-3">{field.hint}</p> : null}
        {error ? <p className="text-xs font-medium text-danger">{error}</p> : null}
      </fieldset>
    );
  }
  return (
    <FormField label={field.label} hint={field.hint} error={error} required={field.required}>
      {(control) =>
        field.type === "select" ? (
          <NativeSelect
            {...control}
            options={field.options}
            placeholder="Selecione…"
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : field.type === "textarea" ? (
          <Textarea
            {...control}
            rows={4}
            maxLength={field.max}
            placeholder={field.placeholder}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          <Input
            {...control}
            maxLength={field.max}
            placeholder={field.placeholder}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value)}
          />
        )
      }
    </FormField>
  );
}

/** Quiz do primeiro acesso: salva cada passo no servidor e, no fim, gera a base de conhecimento. */
export function OnboardingWizard({
  companyName,
  initialAnswers,
  initialStep,
}: {
  companyName: string;
  initialAnswers: QuizAnswers;
  initialStep: number;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<QuizAnswers>(initialAnswers);
  const [index, setIndex] = useState(initialStep);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  const step = QUIZ_STEPS[index]!;
  const last = index === QUIZ_STEPS.length - 1;

  function next() {
    startTransition(async () => {
      const values = Object.fromEntries(step.fields.map((field) => [field.key, answers[field.key]]));
      const saved = await saveOnboardingStepAction(step.id, values);
      if (!saved.ok) {
        setErrors(saved.error.fieldErrors ?? {});
        toast.error(saved.error.message);
        return;
      }
      setErrors({});
      if (!last) {
        setIndex(index + 1);
        window.scrollTo({ top: 0 });
        return;
      }
      const done = await completeOnboardingAction();
      if (!done.ok) {
        toast.error(done.error.message);
        return;
      }
      toast.success(`Tudo pronto! ${done.data.knowledgeEntries} informações foram para a base de conhecimento da ${companyName}.`);
      router.replace("/");
      router.refresh();
    });
  }

  return (
    <>
      <div className="mb-6">
        <p className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
          <Sparkles className="size-3.5" aria-hidden /> Configuração inicial · passo {index + 1} de {QUIZ_STEPS.length}
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-ink">{step.title}</h1>
        <p className="mt-1 text-sm text-ink-2">{step.description}</p>
        <div className="mt-4 flex gap-1" aria-hidden>
          {QUIZ_STEPS.map((item, position) => (
            <span key={item.id} className={cn("h-1.5 flex-1 rounded-full", position <= index ? "bg-navy" : "bg-panel-2")} />
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-5">
          {step.fields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={answers[field.key]}
              error={errors[field.key]?.[0]}
              onChange={(value) => setAnswers((current) => ({ ...current, [field.key]: value }))}
            />
          ))}
        </CardContent>
      </Card>
      <div className="mt-5 flex items-center justify-between">
        <Button variant="ghost" disabled={index === 0 || pending} onClick={() => setIndex(index - 1)}>
          <ChevronLeft /> Voltar
        </Button>
        <Button variant="primary" loading={pending} onClick={next}>
          {last ? "Concluir e abrir o painel" : "Continuar"} {last ? <Check /> : <ChevronRight />}
        </Button>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-ink-3">
        As respostas ficam salvas a cada passo. Elas formam a base de conhecimento só da sua empresa — nenhuma outra empresa tem
        acesso — e podem ser editadas depois em IA &gt; Base de conhecimento.
      </p>
    </>
  );
}
