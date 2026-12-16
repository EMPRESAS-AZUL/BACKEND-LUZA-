"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CLIENT_STATUS, PERSON_TYPE, enumOptions } from "../../shared/labels";
import { createClientAction, updateClientAction } from "../actions";
import { clientSchema, type ClientInput } from "../schemas";

type Option = { id: string; name: string };

type ClientFormProps = {
  mode: "create" | "edit";
  clientId?: string;
  defaults?: Partial<ClientInput>;
  owners: Option[];
  sources: Option[];
  segments: Option[];
};

const toOptions = (items: Option[]) => items.map((item) => ({ value: item.id, label: item.name }));

export function ClientForm({ mode, clientId, defaults, owners, sources, segments }: ClientFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ClientInput>({
    resolver: formResolver<ClientInput>(clientSchema),
    defaultValues: {
      type: "COMPANY",
      name: "",
      tradeName: "",
      document: "",
      email: "",
      phone: "",
      whatsapp: "",
      website: "",
      segmentId: "",
      sourceId: "",
      ownerId: "",
      status: "ACTIVE",
      notes: "",
      ...defaults,
    },
  });
  const { errors } = form.formState;
  const isCompany = useWatch({ control: form.control, name: "type" }) === "COMPANY";

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (mode === "create") {
        const result = await createClientAction(values);
        if (handleActionResult(result, form)) router.push(`/crm/clientes/${result.data.id}`);
      } else if (clientId) {
        const result = await updateClientAction(clientId, values);
        if (handleActionResult(result, form)) router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Identificação</legend>
        <FormField label="Tipo de pessoa" error={errors.type?.message} required>
          {(control) => <NativeSelect {...control} {...form.register("type")} options={enumOptions(PERSON_TYPE)} />}
        </FormField>
        <FormField label={isCompany ? "CNPJ" : "CPF"} error={errors.document?.message} hint="Opcional. Não pode repetir outro cliente.">
          {(control) => <Input {...control} {...form.register("document")} inputMode="numeric" autoComplete="off" />}
        </FormField>
        <FormField label={isCompany ? "Razão social" : "Nome completo"} error={errors.name?.message} required>
          {(control) => <Input {...control} {...form.register("name")} autoComplete="off" maxLength={200} />}
        </FormField>
        {isCompany ? (
          <FormField label="Nome fantasia" error={errors.tradeName?.message}>
            {(control) => <Input {...control} {...form.register("tradeName")} autoComplete="off" maxLength={200} />}
          </FormField>
        ) : null}
        <FormField label="E-mail" error={errors.email?.message}>
          {(control) => <Input {...control} {...form.register("email")} type="email" autoComplete="off" />}
        </FormField>
        <FormField label="Telefone" error={errors.phone?.message}>
          {(control) => <Input {...control} {...form.register("phone")} type="tel" inputMode="tel" autoComplete="off" />}
        </FormField>
        <FormField label="WhatsApp" error={errors.whatsapp?.message}>
          {(control) => <Input {...control} {...form.register("whatsapp")} type="tel" inputMode="tel" autoComplete="off" />}
        </FormField>
        <FormField label="Site" error={errors.website?.message}>
          {(control) => <Input {...control} {...form.register("website")} type="url" placeholder="https://" autoComplete="off" />}
        </FormField>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Relacionamento</legend>
        <FormField label="Segmento" error={errors.segmentId?.message}>
          {(control) => <NativeSelect {...control} {...form.register("segmentId")} options={toOptions(segments)} placeholder="Não informado" />}
        </FormField>
        <FormField label="Origem" error={errors.sourceId?.message}>
          {(control) => <NativeSelect {...control} {...form.register("sourceId")} options={toOptions(sources)} placeholder="Não informada" />}
        </FormField>
        <FormField label="Responsável pela conta" error={errors.ownerId?.message}>
          {(control) => (
            <NativeSelect
              {...control}
              {...form.register("ownerId")}
              options={toOptions(owners)}
              placeholder={mode === "create" ? "Eu mesmo" : "Sem responsável"}
            />
          )}
        </FormField>
        <FormField label="Status" error={errors.status?.message}>
          {(control) => <NativeSelect {...control} {...form.register("status")} options={enumOptions(CLIENT_STATUS)} />}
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
          {mode === "create" ? "Cadastrar cliente" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
