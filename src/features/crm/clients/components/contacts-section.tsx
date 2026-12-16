"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Mail, Pencil, Phone, Plus, Trash2, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { formatPhone } from "@/lib/br-documents";
import { deleteContactAction, saveContactAction } from "../actions";
import { contactSchema, type ContactInput } from "../schemas";

export type ContactItem = {
  id: string;
  name: string;
  position: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  isPrimary: boolean;
  isDecisionMaker: boolean;
  notes: string | null;
};

function ContactForm({ clientId, contact, onDone }: { clientId: string; contact: ContactItem | null; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ContactInput>({
    resolver: formResolver<ContactInput>(contactSchema),
    defaultValues: {
      name: contact?.name ?? "",
      position: contact?.position ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      whatsapp: contact?.whatsapp ?? "",
      isPrimary: contact?.isPrimary ?? false,
      isDecisionMaker: contact?.isDecisionMaker ?? false,
      notes: contact?.notes ?? "",
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await saveContactAction(clientId, contact?.id ?? null, values);
      if (handleActionResult(result, form)) {
        onDone();
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogBody className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nome" error={errors.name?.message} required>
          {(control) => <Input {...control} {...form.register("name")} maxLength={160} />}
        </FormField>
        <FormField label="Cargo" error={errors.position?.message}>
          {(control) => <Input {...control} {...form.register("position")} maxLength={120} />}
        </FormField>
        <FormField label="E-mail" error={errors.email?.message}>
          {(control) => <Input {...control} {...form.register("email")} type="email" />}
        </FormField>
        <FormField label="Telefone" error={errors.phone?.message}>
          {(control) => <Input {...control} {...form.register("phone")} type="tel" inputMode="tel" />}
        </FormField>
        <FormField label="WhatsApp" error={errors.whatsapp?.message}>
          {(control) => <Input {...control} {...form.register("whatsapp")} type="tel" inputMode="tel" />}
        </FormField>
        <div className="flex flex-col justify-end gap-2">
          <Checkbox {...form.register("isPrimary")} label="Contato principal" />
          <Checkbox {...form.register("isDecisionMaker")} label="Decisor" />
        </div>
        <FormField label="Observações" error={errors.notes?.message} className="sm:col-span-2">
          {(control) => <Textarea {...control} {...form.register("notes")} rows={2} maxLength={1000} />}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          Salvar contato
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ContactsSection({ clientId, contacts, canEdit }: { clientId: string; contacts: ContactItem[]; canEdit: boolean }) {
  const router = useRouter();
  // `undefined` = fechado; `null` = novo contato.
  const [editing, setEditing] = useState<ContactItem | null | undefined>(undefined);

  return (
    <Card>
      <CardHeader className="items-center">
        <CardTitle>Contatos</CardTitle>
        {canEdit ? (
          <Button size="sm" onClick={() => setEditing(null)}>
            <Plus /> Novo contato
          </Button>
        ) : null}
      </CardHeader>
      {contacts.length === 0 ? (
        <EmptyState compact icon={UsersRound} title="Nenhum contato" description="Cadastre as pessoas com quem a equipe se relaciona." />
      ) : (
        <ul className="divide-y divide-line-soft">
          {contacts.map((contact) => (
            <li key={contact.id} className="flex items-start gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                  {contact.name}
                  {contact.isPrimary ? <Badge tone="gold">Principal</Badge> : null}
                  {contact.isDecisionMaker ? <Badge tone="info">Decisor</Badge> : null}
                </p>
                {contact.position ? <p className="text-xs text-ink-3">{contact.position}</p> : null}
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
                  {contact.email ? (
                    <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1 hover:underline">
                      <Mail className="size-3" aria-hidden /> {contact.email}
                    </a>
                  ) : null}
                  {contact.phone ? (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3" aria-hidden /> {formatPhone(contact.phone)}
                    </span>
                  ) : null}
                  {contact.whatsapp ? <span>WhatsApp {formatPhone(contact.whatsapp)}</span> : null}
                </p>
                {contact.notes ? <p className="mt-1 text-xs whitespace-pre-line text-ink-3">{contact.notes}</p> : null}
              </div>
              {canEdit ? (
                <div className="flex shrink-0 gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={`Editar contato ${contact.name}`} onClick={() => setEditing(contact)}>
                    <Pencil />
                  </Button>
                  <ConfirmDialog
                    trigger={
                      <Button size="icon-sm" variant="ghost" aria-label={`Excluir contato ${contact.name}`}>
                        <Trash2 />
                      </Button>
                    }
                    title="Excluir contato?"
                    description={`${contact.name} será removido deste cliente.`}
                    confirmLabel="Excluir"
                    onConfirm={async () => {
                      const result = await deleteContactAction(clientId, contact.id);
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
          <DialogHeader title={editing ? "Editar contato" : "Novo contato"} />
          {editing !== undefined ? <ContactForm clientId={clientId} contact={editing} onDone={() => setEditing(undefined)} /> : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
