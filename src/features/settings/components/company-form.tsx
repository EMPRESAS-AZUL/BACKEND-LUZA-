"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { updateCompanyProfileAction } from "../actions";
import { companyProfileSchema, type CompanyProfileInput } from "../schemas";

export function CompanyForm({ defaults, readOnly }: { defaults: CompanyProfileInput; readOnly: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<CompanyProfileInput>({
    resolver: formResolver<CompanyProfileInput>(companyProfileSchema),
    defaultValues: defaults,
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await updateCompanyProfileAction(values);
      if (handleActionResult(result, form)) {
        form.reset(values);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nome de exibição" error={errors.name?.message} required>
          {(control) => <Input {...control} {...form.register("name")} />}
        </FormField>
        <FormField label="Razão social" error={errors.legalName?.message}>
          {(control) => <Input {...control} {...form.register("legalName")} />}
        </FormField>
        <FormField label="CNPJ" error={errors.document?.message}>
          {(control) => <Input {...control} {...form.register("document")} inputMode="numeric" placeholder="00.000.000/0000-00" />}
        </FormField>
        <FormField label="E-mail institucional" error={errors.email?.message}>
          {(control) => <Input {...control} {...form.register("email")} type="email" />}
        </FormField>
        <FormField label="Telefone" error={errors.phone?.message}>
          {(control) => <Input {...control} {...form.register("phone")} inputMode="tel" />}
        </FormField>
        <FormField label="Site" error={errors.website?.message}>
          {(control) => <Input {...control} {...form.register("website")} type="url" placeholder="https://" />}
        </FormField>
      </fieldset>
      {readOnly ? (
        <p className="text-xs text-ink-3">Somente leitura para o seu perfil.</p>
      ) : (
        <div className="flex justify-end border-t border-line-soft pt-4">
          <Button type="submit" variant="primary" loading={pending} disabled={!form.formState.isDirty}>
            Salvar
          </Button>
        </div>
      )}
    </form>
  );
}
