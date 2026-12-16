"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatZipCode } from "@/lib/br-documents";
import { BRAZIL_STATES } from "@/lib/validation";
import { deleteAddressAction, saveAddressAction } from "../actions";
import { addressSchema, type AddressInput } from "../schemas";

export type AddressItem = {
  id: string;
  label: string;
  zipCode: string;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  city: string;
  state: string;
  isPrimary: boolean;
};

const STATE_OPTIONS = BRAZIL_STATES.map((uf) => ({ value: uf, label: uf }));

function AddressForm({ clientId, address, onDone }: { clientId: string; address: AddressItem | null; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<AddressInput>({
    resolver: formResolver<AddressInput>(addressSchema),
    defaultValues: {
      label: address?.label ?? "Comercial",
      zipCode: address ? formatZipCode(address.zipCode) : "",
      street: address?.street ?? "",
      number: address?.number ?? "",
      complement: address?.complement ?? "",
      district: address?.district ?? "",
      city: address?.city ?? "",
      state: (address?.state as AddressInput["state"] | undefined) ?? ("" as AddressInput["state"]),
      isPrimary: address?.isPrimary ?? false,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await saveAddressAction(clientId, address?.id ?? null, values);
      if (handleActionResult(result, form)) {
        onDone();
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogBody className="grid gap-4 sm:grid-cols-6">
        <FormField label="Identificação" error={errors.label?.message} required className="sm:col-span-3">
          {(control) => <Input {...control} {...form.register("label")} maxLength={60} placeholder="Ex.: Sede, Cobrança" />}
        </FormField>
        <FormField label="CEP" error={errors.zipCode?.message} required className="sm:col-span-3">
          {(control) => <Input {...control} {...form.register("zipCode")} inputMode="numeric" placeholder="00000-000" />}
        </FormField>
        <FormField label="Logradouro" error={errors.street?.message} required className="sm:col-span-4">
          {(control) => <Input {...control} {...form.register("street")} maxLength={200} />}
        </FormField>
        <FormField label="Número" error={errors.number?.message} required className="sm:col-span-2">
          {(control) => <Input {...control} {...form.register("number")} maxLength={20} />}
        </FormField>
        <FormField label="Complemento" error={errors.complement?.message} className="sm:col-span-3">
          {(control) => <Input {...control} {...form.register("complement")} maxLength={120} />}
        </FormField>
        <FormField label="Bairro" error={errors.district?.message} required className="sm:col-span-3">
          {(control) => <Input {...control} {...form.register("district")} maxLength={120} />}
        </FormField>
        <FormField label="Cidade" error={errors.city?.message} required className="sm:col-span-4">
          {(control) => <Input {...control} {...form.register("city")} maxLength={120} />}
        </FormField>
        <FormField label="UF" error={errors.state?.message} required className="sm:col-span-2">
          {(control) => <NativeSelect {...control} {...form.register("state")} options={STATE_OPTIONS} placeholder="UF" />}
        </FormField>
        <div className="sm:col-span-6">
          <Checkbox {...form.register("isPrimary")} label="Endereço principal" />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          Salvar endereço
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AddressesSection({ clientId, addresses, canEdit }: { clientId: string; addresses: AddressItem[]; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AddressItem | null | undefined>(undefined);

  return (
    <Card>
      <CardHeader className="items-center">
        <CardTitle>Endereços</CardTitle>
        {canEdit ? (
          <Button size="sm" onClick={() => setEditing(null)}>
            <Plus /> Novo endereço
          </Button>
        ) : null}
      </CardHeader>
      {addresses.length === 0 ? (
        <EmptyState compact icon={MapPin} title="Nenhum endereço" />
      ) : (
        <ul className="divide-y divide-line-soft">
          {addresses.map((address) => (
            <li key={address.id} className="flex items-start gap-3 px-5 py-3">
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex items-center gap-2 font-medium text-ink">
                  {address.label}
                  {address.isPrimary ? <Badge tone="gold">Principal</Badge> : null}
                </p>
                <p className="mt-0.5 text-ink-2">
                  {address.street}, {address.number}
                  {address.complement ? ` — ${address.complement}` : ""}
                </p>
                <p className="text-ink-2">
                  {address.district} · {address.city}/{address.state} · CEP {formatZipCode(address.zipCode)}
                </p>
              </div>
              {canEdit ? (
                <div className="flex shrink-0 gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={`Editar endereço ${address.label}`} onClick={() => setEditing(address)}>
                    <Pencil />
                  </Button>
                  <ConfirmDialog
                    trigger={
                      <Button size="icon-sm" variant="ghost" aria-label={`Excluir endereço ${address.label}`}>
                        <Trash2 />
                      </Button>
                    }
                    title="Excluir endereço?"
                    description={`O endereço "${address.label}" será removido.`}
                    confirmLabel="Excluir"
                    onConfirm={async () => {
                      const result = await deleteAddressAction(clientId, address.id);
                      if (handleActionResult(result)) {
                        router.refresh();
                        return true;
                      }
                      return false;
                    }}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Dialog open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)}>
        <DialogContent size="lg">
          <DialogHeader title={editing ? "Editar endereço" : "Novo endereço"} />
          {editing !== undefined ? <AddressForm clientId={clientId} address={editing} onDone={() => setEditing(undefined)} /> : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
