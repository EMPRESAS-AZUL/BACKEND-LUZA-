"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ACTIVITY_TYPE, enumOptions } from "../../shared/labels";
import { createActivityAction, updateActivityAction } from "../actions";
import { activityCreateSchema, activityUpdateSchema, type ActivityCreateInput } from "../schemas";

type Option = { id: string; name: string };

export type ActivityLinkOptions = {
  leads: Option[];
  clients: Option[];
  deals: Option[];
};

type ActivityFormProps = {
  mode: "create" | "edit";
  activityId?: string;
  defaults?: Partial<ActivityCreateInput>;
  owners: Option[];
  canAssign: boolean;
  /** Vínculos selecionáveis (tela "Nova atividade"); omitido quando o vínculo vem fixo do contexto. */
  linkOptions?: ActivityLinkOptions;
  onDone?: (id: string) => void;
  /** Após cadastrar, abre a lista de atividades com o novo registro destacado (tela "Nova atividade"). */
  redirectToList?: boolean;
  submitLabel?: string;
};

const toOptions = (items: Option[]) => items.map((item) => ({ value: item.id, label: item.name }));

export function ActivityForm({
  mode,
  activityId,
  defaults,
  owners,
  canAssign,
  linkOptions,
  onDone,
  redirectToList = false,
  submitLabel,
}: ActivityFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ActivityCreateInput>({
    resolver: formResolver<ActivityCreateInput>(mode === "create" ? activityCreateSchema : activityUpdateSchema),
    defaultValues: {
      type: "TASK",
      subject: "",
      description: "",
      dueAt: "",
      ownerId: "",
      leadId: "",
      clientId: "",
      dealId: "",
      ...defaults,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (mode === "create") {
        const result = await createActivityAction(values);
        if (handleActionResult(result, form)) {
          if (redirectToList) {
            router.push(`/crm/atividades?filtro=todas&atividade=${result.data.id}`);
            return;
          }
          form.reset({ ...values, subject: "", description: "", dueAt: "" });
          router.refresh();
          onDone?.(result.data.id);
        }
      } else if (activityId) {
        const result = await updateActivityAction(activityId, values);
        if (handleActionResult(result, form)) {
          router.refresh();
          onDone?.(activityId);
        }
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
        <FormField label="Tipo" error={errors.type?.message} required>
          {(control) => <NativeSelect {...control} {...form.register("type")} options={enumOptions(ACTIVITY_TYPE)} />}
        </FormField>
        <FormField label="Assunto" error={errors.subject?.message} required>
          {(control) => <Input {...control} {...form.register("subject")} maxLength={200} />}
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Data e hora" error={errors.dueAt?.message} hint="Horário de Brasília.">
          {(control) => <Input {...control} {...form.register("dueAt")} type="datetime-local" />}
        </FormField>
        {canAssign ? (
          <FormField label="Responsável" error={errors.ownerId?.message}>
            {(control) => <NativeSelect {...control} {...form.register("ownerId")} options={toOptions(owners)} placeholder="Eu mesmo" />}
          </FormField>
        ) : null}
      </div>
      {linkOptions ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Lead" error={errors.leadId?.message}>
            {(control) => <NativeSelect {...control} {...form.register("leadId")} options={toOptions(linkOptions.leads)} placeholder="Nenhum" />}
          </FormField>
          <FormField label="Cliente" error={errors.clientId?.message}>
            {(control) => (
              <NativeSelect {...control} {...form.register("clientId")} options={toOptions(linkOptions.clients)} placeholder="Nenhum" />
            )}
          </FormField>
          <FormField label="Oportunidade" error={errors.dealId?.message}>
            {(control) => <NativeSelect {...control} {...form.register("dealId")} options={toOptions(linkOptions.deals)} placeholder="Nenhuma" />}
          </FormField>
        </div>
      ) : null}
      <FormField label="Descrição" error={errors.description?.message}>
        {(control) => <Textarea {...control} {...form.register("description")} rows={3} maxLength={5000} />}
      </FormField>
      <div className="flex justify-end gap-2">
        <Button type="submit" variant="primary" loading={pending}>
          {submitLabel ?? (mode === "create" ? "Registrar atividade" : "Salvar")}
        </Button>
      </div>
    </form>
  );
}

/** Botão que abre o formulário de nova atividade com o vínculo do registro atual já preenchido. */
export function NewActivityButton({
  defaults,
  owners,
  canAssign,
  label = "Nova atividade",
}: {
  defaults: Partial<ActivityCreateInput>;
  owners: Option[];
  canAssign: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent size="lg">
        <DialogHeader title="Nova atividade" />
        <DialogBody>
          <ActivityForm mode="create" defaults={defaults} owners={owners} canAssign={canAssign} onDone={() => setOpen(false)} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
