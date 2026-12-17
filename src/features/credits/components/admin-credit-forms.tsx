"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { saveCreditPackageAction, updateAiEditPolicyAction } from "../actions";

type Errors = Record<string, string[] | undefined>;

export function EditPolicyForm({ initial }: { initial: { freeBasicEditsPerMonth: number; basicEditCost: number; advancedEditCost: number } }) {
  const router = useRouter();
  const [values, setValues] = useState({
    freeBasicEditsPerMonth: String(initial.freeBasicEditsPerMonth),
    basicEditCost: String(initial.basicEditCost),
    advancedEditCost: String(initial.advancedEditCost),
  });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await updateAiEditPolicyAction(values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) router.refresh();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Básicas grátis por mês" error={errors.freeBasicEditsPerMonth?.[0]}>
          {(control) => <Input {...control} inputMode="numeric" value={values.freeBasicEditsPerMonth} onChange={set("freeBasicEditsPerMonth")} />}
        </FormField>
        <FormField label="Custo da básica após a cota" error={errors.basicEditCost?.[0]}>
          {(control) => <Input {...control} inputMode="numeric" value={values.basicEditCost} onChange={set("basicEditCost")} />}
        </FormField>
        <FormField label="Custo da avançada" error={errors.advancedEditCost?.[0]}>
          {(control) => <Input {...control} inputMode="numeric" value={values.advancedEditCost} onChange={set("advancedEditCost")} />}
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" variant="primary" loading={pending}>
          Salvar regra
        </Button>
      </div>
    </form>
  );
}

export function CreditPackageForm({ pack }: { pack?: { id: string; name: string; credits: number; priceCents: number; active: boolean } }) {
  const router = useRouter();
  const initial = {
    name: pack?.name ?? "",
    credits: pack ? String(pack.credits) : "",
    price: pack ? (pack.priceCents / 100).toFixed(2).replace(".", ",") : "",
    active: pack?.active ?? true,
  };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-[1fr_110px_120px_auto_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await saveCreditPackageAction(pack?.id ?? null, values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) {
            if (!pack) setValues(initial);
            router.refresh();
          }
        });
      }}
    >
      <FormField label="Pacote" error={errors.name?.[0]}>
        {(control) => <Input {...control} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />}
      </FormField>
      <FormField label="Créditos" error={errors.credits?.[0]}>
        {(control) => <Input {...control} inputMode="numeric" value={values.credits} onChange={(event) => setValues({ ...values, credits: event.target.value })} />}
      </FormField>
      <FormField label="Preço (R$)" error={errors.price?.[0]}>
        {(control) => <Input {...control} inputMode="decimal" value={values.price} onChange={(event) => setValues({ ...values, price: event.target.value })} />}
      </FormField>
      <Checkbox label="Ativo" checked={values.active} onChange={(event) => setValues({ ...values, active: event.target.checked })} />
      <Button type="submit" size="sm" variant={pack ? "secondary" : "primary"} loading={pending}>
        {pack ? "Salvar" : "Adicionar"}
      </Button>
    </form>
  );
}
