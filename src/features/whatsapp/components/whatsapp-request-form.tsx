"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { requestWhatsAppConnectionAction } from "../actions";

export function WhatsAppRequestForm({ defaults }: { defaults: { phoneNumber: string; displayName: string } }) {
  const router = useRouter();
  const [values, setValues] = useState({ ...defaults, notes: "" });
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await requestWhatsAppConnectionAction(values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) router.refresh();
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Número do WhatsApp" error={errors.phoneNumber?.[0]} hint="Com DDI e DDD. Ex.: 55 11 99999-0000" required>
          {(control) => <Input {...control} inputMode="tel" value={values.phoneNumber} onChange={set("phoneNumber")} />}
        </FormField>
        <FormField label="Nome exibido" error={errors.displayName?.[0]} required>
          {(control) => <Input {...control} maxLength={80} value={values.displayName} onChange={set("displayName")} />}
        </FormField>
      </div>
      <FormField label="Observações" error={errors.notes?.[0]} hint="Ex.: o número já usa o WhatsApp Business no celular.">
        {(control) => <Textarea {...control} rows={3} maxLength={500} value={values.notes} onChange={set("notes")} />}
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={pending}>
          Pedir conexão
        </Button>
      </div>
    </form>
  );
}
