"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { createDealAction, updateDealAction } from "../actions";
import { dealCreateSchema, dealUpdateSchema, type DealCreateInput } from "../schemas";

type Option = { id: string; name: string };

type DealFormProps = {
  mode: "create" | "edit";
  dealId?: string;
  defaults?: Partial<DealCreateInput>;
  owners: Option[];
  /** Com `deals:view_all` é possível definir outro responsável. */
  canAssign: boolean;
  /** Somente no cadastro: vínculos e etapa inicial. */
  clients?: Option[];
  leads?: Option[];
  openStages?: Option[];
};

const toOptions = (items: Option[]) => items.map((item) => ({ value: item.id, label: item.name }));

export function DealForm({ mode, dealId, defaults, owners, canAssign, clients = [], leads = [], openStages = [] }: DealFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<DealCreateInput>({
    resolver: formResolver<DealCreateInput>(mode === "create" ? dealCreateSchema : dealUpdateSchema),
    defaultValues: {
      title: "",
      clientId: "",
      leadId: "",
      stageId: openStages[0]?.id ?? "",
      ownerId: "",
      productInterest: "",
      value: "",
      probability: "",
      expectedCloseDate: "",
      description: "",
      ...defaults,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (mode === "create") {
        const result = await createDealAction(values);
        if (handleActionResult(result, form)) router.push(`/crm/oportunidades/${result.data.id}`);
      } else if (dealId) {
        const result = await updateDealAction(dealId, values);
        if (handleActionResult(result, form)) router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Título" error={errors.title?.message} required className="sm:col-span-2">
          {(control) => <Input {...control} {...form.register("title")} maxLength={200} placeholder="Ex.: Atendimento automatizado — Loja Centro" />}
        </FormField>
        {mode === "create" ? (
          <>
            <FormField label="Cliente" error={errors.clientId?.message} hint="Informe o cliente ou, se ainda não convertido, o lead.">
              {(control) => <NativeSelect {...control} {...form.register("clientId")} options={toOptions(clients)} placeholder="Nenhum" />}
            </FormField>
            <FormField label="Lead" error={errors.leadId?.message}>
              {(control) => <NativeSelect {...control} {...form.register("leadId")} options={toOptions(leads)} placeholder="Nenhum" />}
            </FormField>
            <FormField label="Etapa inicial" error={errors.stageId?.message}>
              {(control) => <NativeSelect {...control} {...form.register("stageId")} options={toOptions(openStages)} />}
            </FormField>
          </>
        ) : null}
        {canAssign ? (
          <FormField label="Responsável" error={errors.ownerId?.message}>
            {(control) => (
              <NativeSelect {...control} {...form.register("ownerId")} options={toOptions(owners)} placeholder={mode === "create" ? "Eu mesmo" : "Manter atual"} />
            )}
          </FormField>
        ) : null}
        <FormField label="Produto ou agente de interesse" error={errors.productInterest?.message}>
          {(control) => <Input {...control} {...form.register("productInterest")} maxLength={200} />}
        </FormField>
        <FormField label="Valor estimado (R$)" error={errors.value?.message}>
          {(control) => <Input {...control} {...form.register("value")} inputMode="decimal" placeholder="0,00" />}
        </FormField>
        <FormField label="Probabilidade (%)" error={errors.probability?.message} hint="Vazio = padrão da etapa.">
          {(control) => <Input {...control} {...form.register("probability")} inputMode="numeric" placeholder="Padrão da etapa" />}
        </FormField>
        <FormField label="Previsão de fechamento" error={errors.expectedCloseDate?.message}>
          {(control) => <Input {...control} {...form.register("expectedCloseDate")} type="date" />}
        </FormField>
        <FormField label="Descrição" error={errors.description?.message} className="sm:col-span-2">
          {(control) => <Textarea {...control} {...form.register("description")} rows={3} maxLength={5000} />}
        </FormField>
      </div>
      <div className="flex justify-end gap-2">
        {mode === "create" ? (
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" variant="primary" loading={pending}>
          {mode === "create" ? "Criar oportunidade" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
