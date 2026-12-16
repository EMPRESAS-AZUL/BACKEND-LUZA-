"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { LEAD_EDITABLE_STATUSES, LEAD_STATUS, enumOptions } from "../../shared/labels";
import { createLeadAction, updateLeadAction } from "../actions";
import { leadSchema, type LeadInput } from "../schemas";

type Option = { id: string; name: string };

type LeadFormProps = {
  mode: "create" | "edit";
  leadId?: string;
  defaults?: Partial<LeadInput>;
  owners: Option[];
  sources: Option[];
  segments: Option[];
  /** Com `leads:assign` é possível escolher outro responsável. */
  canAssign: boolean;
};

const toOptions = (items: Option[]) => items.map((item) => ({ value: item.id, label: item.name }));

export function LeadForm({ mode, leadId, defaults, owners, sources, segments, canAssign }: LeadFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<LeadInput>({
    resolver: formResolver<LeadInput>(leadSchema),
    defaultValues: {
      name: "",
      companyName: "",
      document: "",
      email: "",
      phone: "",
      whatsapp: "",
      sourceId: "",
      segmentId: "",
      interest: "",
      ownerId: "",
      status: "NEW",
      notes: "",
      ...defaults,
    },
  });
  const { errors } = form.formState;
  // Descartar tem fluxo próprio (com motivo); a opção só aparece para manter um lead já descartado.
  const statusKeys = LEAD_EDITABLE_STATUSES.filter((status) => status !== "DISCARDED" || defaults?.status === "DISCARDED");

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (mode === "create") {
        const result = await createLeadAction(values);
        if (handleActionResult(result, form)) router.push(`/crm/leads/${result.data.id}`);
      } else if (leadId) {
        const result = await updateLeadAction(leadId, values);
        if (handleActionResult(result, form)) router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Identificação</legend>
        <FormField label="Nome do contato" error={errors.name?.message} required>
          {(control) => <Input {...control} {...form.register("name")} autoComplete="off" maxLength={160} />}
        </FormField>
        <FormField label="Empresa" error={errors.companyName?.message}>
          {(control) => <Input {...control} {...form.register("companyName")} autoComplete="off" maxLength={200} />}
        </FormField>
        <FormField label="CPF ou CNPJ" error={errors.document?.message} hint="Opcional. Validado pelos dígitos verificadores.">
          {(control) => <Input {...control} {...form.register("document")} inputMode="numeric" autoComplete="off" />}
        </FormField>
        <FormField label="E-mail" error={errors.email?.message}>
          {(control) => <Input {...control} {...form.register("email")} type="email" autoComplete="off" />}
        </FormField>
        <FormField label="Telefone" error={errors.phone?.message}>
          {(control) => <Input {...control} {...form.register("phone")} type="tel" inputMode="tel" autoComplete="off" />}
        </FormField>
        <FormField label="WhatsApp" error={errors.whatsapp?.message}>
          {(control) => <Input {...control} {...form.register("whatsapp")} type="tel" inputMode="tel" autoComplete="off" />}
        </FormField>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Qualificação</legend>
        <FormField label="Origem" error={errors.sourceId?.message}>
          {(control) => <NativeSelect {...control} {...form.register("sourceId")} options={toOptions(sources)} placeholder="Não informada" />}
        </FormField>
        <FormField label="Segmento" error={errors.segmentId?.message}>
          {(control) => <NativeSelect {...control} {...form.register("segmentId")} options={toOptions(segments)} placeholder="Não informado" />}
        </FormField>
        <FormField label="Status" error={errors.status?.message}>
          {(control) => <NativeSelect {...control} {...form.register("status")} options={enumOptions(LEAD_STATUS, statusKeys)} />}
        </FormField>
        {canAssign ? (
          <FormField label="Responsável" error={errors.ownerId?.message}>
            {(control) => <NativeSelect {...control} {...form.register("ownerId")} options={toOptions(owners)} placeholder="Eu mesmo" />}
          </FormField>
        ) : null}
        <FormField label="Interesse" error={errors.interest?.message} className="sm:col-span-2">
          {(control) => <Textarea {...control} {...form.register("interest")} rows={2} maxLength={2000} />}
        </FormField>
        <FormField label="Observações" error={errors.notes?.message} className="sm:col-span-2">
          {(control) => <Textarea {...control} {...form.register("notes")} rows={3} maxLength={5000} />}
        </FormField>
      </fieldset>

      <div className="flex justify-end gap-2">
        {mode === "create" ? (
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" variant="primary" loading={pending}>
          {mode === "create" ? "Cadastrar lead" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
