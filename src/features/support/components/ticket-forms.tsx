"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { createTicketAction, replyToTicketAction, updateTicketAction } from "../actions";
import { TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "../labels";

type Errors = Record<string, string[] | undefined>;
const options = (record: Record<string, string | { label: string }>) =>
  Object.entries(record).map(([value, item]) => ({ value, label: typeof item === "string" ? item : item.label }));

export function NewTicketForm({ agents }: { agents: { id: string; displayName: string }[] }) {
  const router = useRouter();
  const [values, setValues] = useState({ subject: "", description: "", category: "OTHER", priority: "MEDIUM", agentId: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await createTicketAction(values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) router.push(`/suporte/${result.data.id}`);
        });
      }}
    >
      <FormField label="Assunto" error={errors.subject?.[0]} required>
        {(control) => <Input {...control} maxLength={200} value={values.subject} onChange={set("subject")} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Categoria" error={errors.category?.[0]} required>
          {(control) => <NativeSelect {...control} options={options(TICKET_CATEGORY)} value={values.category} onChange={set("category")} />}
        </FormField>
        <FormField label="Prioridade" error={errors.priority?.[0]} hint="Urgente: a operação está parada." required>
          {(control) => <NativeSelect {...control} options={options(TICKET_PRIORITY)} value={values.priority} onChange={set("priority")} />}
        </FormField>
      </div>
      {agents.length > 0 ? (
        <FormField label="Agente relacionada" error={errors.agentId?.[0]}>
          {(control) => (
            <NativeSelect
              {...control}
              placeholder="Nenhuma"
              options={agents.map((agent) => ({ value: agent.id, label: agent.displayName }))}
              value={values.agentId}
              onChange={set("agentId")}
            />
          )}
        </FormField>
      ) : null}
      <FormField label="Descrição" error={errors.description?.[0]} hint="Conte o que aconteceu, quando e o que esperava." required>
        {(control) => <Textarea {...control} rows={7} maxLength={8000} value={values.description} onChange={set("description")} />}
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={pending}>
          Abrir chamado
        </Button>
      </div>
    </form>
  );
}

export function TicketReplyForm({ ticketId, staff }: { ticketId: string; staff: boolean }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await replyToTicketAction(ticketId, { body, internal });
          if (handleActionResult(result)) {
            setBody("");
            setInternal(false);
            router.refresh();
          }
        });
      }}
    >
      <Textarea aria-label="Mensagem" rows={4} maxLength={8000} placeholder="Escreva sua mensagem…" value={body} onChange={(event) => setBody(event.target.value)} />
      <div className="flex items-center justify-between gap-3">
        {staff ? (
          <Checkbox
            label="Nota interna"
            description="Visível só para a equipe Azul."
            checked={internal}
            onChange={(event) => setInternal(event.target.checked)}
          />
        ) : (
          <span />
        )}
        <Button type="submit" variant="primary" loading={pending} disabled={!body.trim()}>
          {internal ? "Salvar nota" : "Enviar"}
        </Button>
      </div>
    </form>
  );
}

export function TicketStaffControls({
  ticketId,
  status,
  priority,
  assigneeId,
  staffUsers,
}: {
  ticketId: string;
  status: string;
  priority: string;
  assigneeId: string | null;
  staffUsers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [values, setValues] = useState({ status, priority, assigneeId: assigneeId ?? "" });
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          if (handleActionResult(await updateTicketAction(ticketId, values))) router.refresh();
        });
      }}
    >
      <FormField label="Status">{(control) => <NativeSelect {...control} options={options(TICKET_STATUS)} value={values.status} onChange={set("status")} />}</FormField>
      <FormField label="Prioridade">
        {(control) => <NativeSelect {...control} options={options(TICKET_PRIORITY)} value={values.priority} onChange={set("priority")} />}
      </FormField>
      <FormField label="Responsável">
        {(control) => (
          <NativeSelect
            {...control}
            placeholder="Sem responsável"
            options={staffUsers.map((item) => ({ value: item.id, label: item.name }))}
            value={values.assigneeId}
            onChange={set("assigneeId")}
          />
        )}
      </FormField>
      <Button type="submit" variant="primary" size="sm" loading={pending}>
        Salvar
      </Button>
    </form>
  );
}
