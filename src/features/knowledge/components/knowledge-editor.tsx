"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { saveKnowledgeEntryAction } from "../actions";

const KINDS = {
  COMPANY: "Empresa",
  PRODUCTS: "Produtos e serviços",
  AUDIENCE: "Público",
  SERVICE: "Atendimento",
  TONE: "Tom de voz",
  GOALS: "Objetivos",
  FAQ: "Perguntas frequentes",
  POLICIES: "Políticas",
  RESTRICTIONS: "Restrições",
  CONTACT: "Contato humano",
  OTHER: "Outros",
};

type Entry = { id: string; kind: string; title: string; content: string };

/** Cria ou edita uma entrada da base de conhecimento. */
export function KnowledgeEditor({ entry }: { entry?: Entry }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ kind: entry?.kind ?? "OTHER", title: entry?.title ?? "", content: entry?.content ?? "" });
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const result = await saveKnowledgeEntryAction(entry?.id ?? null, values);
      if (!result.ok) setErrors(result.error.fieldErrors ?? {});
      if (handleActionResult(result)) {
        setOpen(false);
        setErrors({});
        if (!entry) setValues({ kind: "OTHER", title: "", content: "" });
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {entry ? (
          <Button size="sm" variant="ghost" aria-label={`Editar ${entry.title}`}>
            <Pencil />
          </Button>
        ) : (
          <Button variant="primary">
            <Plus /> Nova informação
          </Button>
        )}
      </DialogTrigger>
      <DialogContent size="lg">
        <form
          className="flex flex-col gap-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <h2 className="text-[15px] font-semibold text-ink">{entry ? "Editar informação" : "Nova informação"}</h2>
          <FormField label="Assunto" error={errors.kind?.[0]} required>
            {(control) => (
              <NativeSelect
                {...control}
                options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))}
                value={values.kind}
                onChange={(event) => setValues({ ...values, kind: event.target.value })}
              />
            )}
          </FormField>
          <FormField label="Título" error={errors.title?.[0]} required>
            {(control) => <Input {...control} maxLength={200} value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} />}
          </FormField>
          <FormField label="Conteúdo" error={errors.content?.[0]} hint="Escreva como explicaria para uma pessoa nova na equipe." required>
            {(control) => (
              <Textarea {...control} rows={8} maxLength={8000} value={values.content} onChange={(event) => setValues({ ...values, content: event.target.value })} />
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" loading={pending}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
