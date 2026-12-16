"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ArrowRightLeft, Ban, MoreHorizontal, Trash2, UserRoundCog } from "lucide-react";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PERSON_TYPE, enumOptions } from "../../shared/labels";
import { assignLeadAction, convertLeadAction, deleteLeadAction, discardLeadAction } from "../actions";
import { convertLeadSchema, discardLeadSchema, type ConvertLeadInput } from "../schemas";

type Option = { id: string; name: string };

type LeadSummary = {
  id: string;
  name: string;
  companyName: string | null;
  document: string | null;
  ownerId: string | null;
  status: string;
};

type LeadActionsProps = {
  lead: LeadSummary;
  permissions: { canConvert: boolean; canUpdate: boolean; canAssign: boolean; canDelete: boolean };
  owners: Option[];
  clients: Option[];
  /** Etapas em andamento do pipeline padrão (destino da oportunidade criada na conversão). */
  openStages: Option[];
};

const toOptions = (items: Option[]) => items.map((item) => ({ value: item.id, label: item.name }));

function ConvertDialog({ lead, clients, openStages, onClose }: { lead: LeadSummary; clients: Option[]; openStages: Option[]; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const documentDigits = lead.document ?? "";
  const form = useForm<ConvertLeadInput>({
    resolver: formResolver<ConvertLeadInput>(convertLeadSchema),
    defaultValues: {
      mode: "new",
      clientId: "",
      type: documentDigits.length === 11 ? "INDIVIDUAL" : "COMPANY",
      clientName: lead.companyName || lead.name,
      tradeName: "",
      document: documentDigits,
      createDeal: false,
      dealTitle: lead.companyName ? `Oportunidade — ${lead.companyName}` : "",
      dealValue: "",
      dealStageId: openStages[0]?.id ?? "",
    },
  });
  const { errors } = form.formState;
  const mode = useWatch({ control: form.control, name: "mode" });
  const createDeal = useWatch({ control: form.control, name: "createDeal" });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await convertLeadAction(lead.id, values);
      if (handleActionResult(result, form)) {
        onClose();
        router.push(result.data.dealId ? `/crm/oportunidades/${result.data.dealId}` : `/crm/clientes/${result.data.clientId}`);
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogBody className="flex flex-col gap-4">
        <FormField label="Cliente" error={errors.mode?.message}>
          {(control) => (
            <NativeSelect
              {...control}
              {...form.register("mode")}
              options={[
                { value: "new", label: "Cadastrar novo cliente" },
                { value: "existing", label: "Vincular a um cliente existente" },
              ]}
            />
          )}
        </FormField>
        {mode === "existing" ? (
          <FormField label="Cliente existente" error={errors.clientId?.message} required>
            {(control) => <NativeSelect {...control} {...form.register("clientId")} options={toOptions(clients)} placeholder="Selecione" />}
          </FormField>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tipo" error={errors.type?.message}>
              {(control) => <NativeSelect {...control} {...form.register("type")} options={enumOptions(PERSON_TYPE)} />}
            </FormField>
            <FormField label="CPF ou CNPJ" error={errors.document?.message}>
              {(control) => <Input {...control} {...form.register("document")} inputMode="numeric" autoComplete="off" />}
            </FormField>
            <FormField label="Nome / razão social" error={errors.clientName?.message} required>
              {(control) => <Input {...control} {...form.register("clientName")} maxLength={200} />}
            </FormField>
            <FormField label="Nome fantasia" error={errors.tradeName?.message}>
              {(control) => <Input {...control} {...form.register("tradeName")} maxLength={200} />}
            </FormField>
          </div>
        )}
        <div className="rounded-control border border-line-soft bg-panel-2 p-3">
          <Checkbox {...form.register("createDeal")} label="Abrir uma oportunidade" description="Cria o negócio no pipeline padrão, vinculado ao cliente." />
          {createDeal ? (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <FormField label="Título" error={errors.dealTitle?.message} required className="sm:col-span-2">
                {(control) => <Input {...control} {...form.register("dealTitle")} maxLength={200} />}
              </FormField>
              <FormField label="Valor estimado (R$)" error={errors.dealValue?.message}>
                {(control) => <Input {...control} {...form.register("dealValue")} inputMode="decimal" placeholder="0,00" />}
              </FormField>
              <FormField label="Etapa inicial" error={errors.dealStageId?.message}>
                {(control) => <NativeSelect {...control} {...form.register("dealStageId")} options={toOptions(openStages)} />}
              </FormField>
            </div>
          ) : null}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          Converter
        </Button>
      </DialogFooter>
    </form>
  );
}

function DiscardDialog({ leadId, onClose }: { leadId: string; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<{ reason: string }>({ resolver: formResolver<{ reason: string }>(discardLeadSchema), defaultValues: { reason: "" } });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await discardLeadAction(leadId, values);
      if (handleActionResult(result, form)) {
        onClose();
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogBody>
        <FormField label="Motivo do descarte" error={form.formState.errors.reason?.message} required>
          {(control) => <Textarea {...control} {...form.register("reason")} rows={3} maxLength={500} />}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={pending}>
          Descartar lead
        </Button>
      </DialogFooter>
    </form>
  );
}

function AssignDialog({ leadId, ownerId, owners, onClose }: { leadId: string; ownerId: string | null; owners: Option[]; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(ownerId ?? "");
  const [error, setError] = useState<string>();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await assignLeadAction(leadId, { ownerId: value });
      if (handleActionResult(result)) {
        onClose();
        router.refresh();
      } else {
        setError(result.error.fieldErrors?.ownerId?.[0]);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogBody>
        <FormField label="Responsável" error={error} required>
          {(control) => (
            <NativeSelect {...control} value={value} onChange={(event) => setValue(event.target.value)} options={toOptions(owners)} placeholder="Selecione" />
          )}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          Atribuir
        </Button>
      </DialogFooter>
    </form>
  );
}

export function LeadActions({ lead, permissions, owners, clients, openStages }: LeadActionsProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"convert" | "discard" | "assign" | "delete" | null>(null);
  const close = () => setDialog(null);
  const isOpen = lead.status !== "CONVERTED" && lead.status !== "DISCARDED";
  const canConvert = permissions.canConvert && isOpen;
  const canDiscard = permissions.canUpdate && isOpen;
  const canAssign = permissions.canAssign && lead.status !== "CONVERTED";
  const canDelete = permissions.canDelete && lead.status !== "CONVERTED";

  if (!canConvert && !canDiscard && !canAssign && !canDelete) return null;

  return (
    <div className="flex items-center gap-2">
      {canConvert ? (
        <Button variant="primary" onClick={() => setDialog("convert")}>
          <ArrowRightLeft /> Converter em cliente
        </Button>
      ) : null}
      {canDiscard || canAssign || canDelete ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" aria-label="Mais ações do lead">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canAssign ? (
              <DropdownMenuItem onSelect={() => setDialog("assign")}>
                <UserRoundCog /> Atribuir responsável
              </DropdownMenuItem>
            ) : null}
            {canDiscard ? (
              <DropdownMenuItem onSelect={() => setDialog("discard")}>
                <Ban /> Descartar
              </DropdownMenuItem>
            ) : null}
            {canDelete ? (
              <DropdownMenuItem tone="danger" onSelect={() => setDialog("delete")}>
                <Trash2 /> Excluir
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <Dialog open={dialog === "convert"} onOpenChange={(open) => !open && close()}>
        <DialogContent size="lg">
          <DialogHeader title="Converter lead em cliente" description="O lead fica marcado como convertido e passa a apontar para o cliente." />
          <ConvertDialog lead={lead} clients={clients} openStages={openStages} onClose={close} />
        </DialogContent>
      </Dialog>
      <Dialog open={dialog === "discard"} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader title="Descartar lead" description="O lead sai da fila ativa. É possível reabri-lo depois alterando o status." />
          <DiscardDialog leadId={lead.id} onClose={close} />
        </DialogContent>
      </Dialog>
      <Dialog open={dialog === "assign"} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader title="Atribuir responsável" description="O novo responsável recebe uma notificação." />
          <AssignDialog leadId={lead.id} ownerId={lead.ownerId} owners={owners} onClose={close} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => !open && close()}
        title="Excluir lead?"
        description={`"${lead.name}" deixará de aparecer nas listas. A exclusão é registrada na auditoria.`}
        confirmLabel="Excluir"
        onConfirm={async () => {
          const result = await deleteLeadAction(lead.id);
          if (handleActionResult(result)) {
            router.push("/crm/leads");
            return true;
          }
          return false;
        }}
      />
    </div>
  );
}
