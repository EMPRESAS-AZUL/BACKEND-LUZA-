"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound, UserPlus } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { grantCreditsAction } from "@/features/credits/actions";
import { contractAgentAction } from "@/features/org-agents/actions";
import {
  addCustomerUserAction,
  createCustomerOrganizationAction,
  resetCustomerUserPasswordAction,
  updateCustomerOrganizationAction,
} from "../actions";
import { CredentialsNotice } from "./credentials-notice";

type Errors = Record<string, string[] | undefined>;
type Credentials = { email: string; temporaryPassword: string };

export type OrganizationValues = {
  name: string;
  tradeName: string;
  document: string;
  email: string;
  phone: string;
  freeEditsPerMonth: string;
};

function OrganizationFields({ values, setValues, errors }: { values: OrganizationValues; setValues: (values: OrganizationValues) => void; errors: Errors }) {
  const set = (key: keyof OrganizationValues) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Razão social / nome" error={errors.name?.[0]} required>
          {(control) => <Input {...control} maxLength={200} value={values.name} onChange={set("name")} />}
        </FormField>
        <FormField label="Nome fantasia" error={errors.tradeName?.[0]}>
          {(control) => <Input {...control} maxLength={200} value={values.tradeName} onChange={set("tradeName")} />}
        </FormField>
        <FormField label="CNPJ ou CPF" error={errors.document?.[0]}>
          {(control) => <Input {...control} inputMode="numeric" value={values.document} onChange={set("document")} />}
        </FormField>
        <FormField label="Telefone" error={errors.phone?.[0]}>
          {(control) => <Input {...control} inputMode="tel" value={values.phone} onChange={set("phone")} />}
        </FormField>
        <FormField label="E-mail da empresa" error={errors.email?.[0]}>
          {(control) => <Input {...control} type="email" value={values.email} onChange={set("email")} />}
        </FormField>
        <FormField label="Edições básicas grátis por mês" error={errors.freeEditsPerMonth?.[0]} hint="Vazio = regra geral da plataforma.">
          {(control) => <Input {...control} inputMode="numeric" value={values.freeEditsPerMonth} onChange={set("freeEditsPerMonth")} />}
        </FormField>
      </div>
    </>
  );
}

const EMPTY: OrganizationValues = { name: "", tradeName: "", document: "", email: "", phone: "", freeEditsPerMonth: "" };

export function NewOrganizationForm() {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY);
  const [owner, setOwner] = useState({ name: "", email: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [created, setCreated] = useState<{ id: string; credentials: Credentials } | null>(null);
  const [pending, startTransition] = useTransition();

  if (created) {
    return <CredentialsNotice {...created.credentials} onClose={() => router.push(`/admin/clientes/${created.id}`)} />;
  }
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await createCustomerOrganizationAction({ ...values, ownerName: owner.name, ownerEmail: owner.email });
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) setCreated({ id: result.data.organizationId, credentials: result.data.credentials });
        });
      }}
    >
      <OrganizationFields values={values} setValues={setValues} errors={errors} />
      <h2 className="mt-2 text-sm font-semibold text-ink">Gestor da empresa (primeiro acesso)</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nome" error={errors.ownerName?.[0]} required>
          {(control) => <Input {...control} maxLength={120} value={owner.name} onChange={(event) => setOwner({ ...owner, name: event.target.value })} />}
        </FormField>
        <FormField label="E-mail de acesso" error={errors.ownerEmail?.[0]} required>
          {(control) => <Input {...control} type="email" value={owner.email} onChange={(event) => setOwner({ ...owner, email: event.target.value })} />}
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={pending}>
          Cadastrar empresa
        </Button>
      </div>
    </form>
  );
}

export function EditOrganizationForm({ organizationId, initial }: { organizationId: string; initial: OrganizationValues }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await updateCustomerOrganizationAction(organizationId, values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) router.refresh();
        });
      }}
    >
      <OrganizationFields values={values} setValues={setValues} errors={errors} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" loading={pending}>
          Salvar dados
        </Button>
      </div>
    </form>
  );
}

export function AddCustomerUserDialog({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ name: "", email: "", roleKey: "customer_member" });
  const [errors, setErrors] = useState<Errors>({});
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [pending, startTransition] = useTransition();
  function close() {
    setOpen(false);
    setCredentials(null);
    setValues({ name: "", email: "", roleKey: "customer_member" });
    router.refresh();
  }
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlus /> Adicionar usuário
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div className="flex flex-col gap-4 p-5">
          <h2 className="text-[15px] font-semibold text-ink">Novo usuário da empresa</h2>
          {credentials ? (
            <CredentialsNotice {...credentials} onClose={close} />
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                startTransition(async () => {
                  const result = await addCustomerUserAction(organizationId, values);
                  if (!result.ok) setErrors(result.error.fieldErrors ?? {});
                  if (handleActionResult(result)) setCredentials(result.data);
                });
              }}
            >
              <FormField label="Nome" error={errors.name?.[0]} required>
                {(control) => <Input {...control} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />}
              </FormField>
              <FormField label="E-mail" error={errors.email?.[0]} required>
                {(control) => <Input {...control} type="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />}
              </FormField>
              <FormField label="Perfil" hint="Gestor: configura agentes, compra créditos e responde o quiz. Colaborador: usa o CRM e o suporte.">
                {(control) => (
                  <NativeSelect
                    {...control}
                    options={[
                      { value: "customer_owner", label: "Gestor da empresa" },
                      { value: "customer_member", label: "Colaborador" },
                    ]}
                    value={values.roleKey}
                    onChange={(event) => setValues({ ...values, roleKey: event.target.value })}
                  />
                )}
              </FormField>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" loading={pending}>
                  Criar usuário
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ResetCustomerPasswordButton({ organizationId, userId, userName }: { organizationId: string; userId: string; userName: string }) {
  const router = useRouter();
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Dialog
      open={credentials !== null}
      onOpenChange={(next) => {
        if (!next) {
          setCredentials(null);
          router.refresh();
        }
      }}
    >
      <Button
        size="sm"
        variant="ghost"
        loading={pending}
        aria-label={`Gerar senha provisória para ${userName}`}
        onClick={() =>
          startTransition(async () => {
            const result = await resetCustomerUserPasswordAction(organizationId, userId);
            if (handleActionResult(result)) setCredentials(result.data);
          })
        }
      >
        <KeyRound /> Nova senha
      </Button>
      <DialogContent>
        <div className="p-5">{credentials ? <CredentialsNotice {...credentials} onClose={() => setCredentials(null)} /> : null}</div>
      </DialogContent>
    </Dialog>
  );
}

export function ContractAgentForm({ organizationId, agents }: { organizationId: string; agents: { id: string; name: string; area: string | null }[] }) {
  const router = useRouter();
  const [values, setValues] = useState({ baseAgentId: "", displayName: "", purpose: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  if (agents.length === 0) return <p className="text-sm text-ink-3">Todas as agentes do catálogo já foram contratadas por esta empresa.</p>;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await contractAgentAction(organizationId, values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) {
            setValues({ baseAgentId: "", displayName: "", purpose: "" });
            router.refresh();
          }
        });
      }}
    >
      <FormField label="Agente do catálogo" error={errors.baseAgentId?.[0]} required>
        {(control) => (
          <NativeSelect
            {...control}
            placeholder="Selecione…"
            options={agents.map((agent) => ({ value: agent.id, label: agent.area ? `${agent.name} · ${agent.area}` : agent.name }))}
            value={values.baseAgentId}
            onChange={(event) => {
              const base = agents.find((agent) => agent.id === event.target.value);
              setValues({ ...values, baseAgentId: event.target.value, displayName: values.displayName || base?.name || "" });
            }}
          />
        )}
      </FormField>
      <FormField label="Nome para o cliente" error={errors.displayName?.[0]} required>
        {(control) => <Input {...control} maxLength={80} value={values.displayName} onChange={(event) => setValues({ ...values, displayName: event.target.value })} />}
      </FormField>
      <FormField label="Função na empresa" error={errors.purpose?.[0]}>
        {(control) => <Textarea {...control} rows={2} maxLength={300} value={values.purpose} onChange={(event) => setValues({ ...values, purpose: event.target.value })} />}
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" loading={pending}>
          Contratar
        </Button>
      </div>
    </form>
  );
}

export function GrantCreditsForm({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [values, setValues] = useState({ amount: "", description: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await grantCreditsAction(organizationId, values);
          if (!result.ok) setErrors(result.error.fieldErrors ?? {});
          if (handleActionResult(result)) {
            setValues({ amount: "", description: "" });
            router.refresh();
          }
        });
      }}
    >
      <div className="grid grid-cols-[120px_1fr] gap-3">
        <FormField label="Créditos" error={errors.amount?.[0]} hint="Negativo = ajuste." required>
          {(control) => <Input {...control} inputMode="numeric" value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} />}
        </FormField>
        <FormField label="Motivo" error={errors.description?.[0]} required>
          {(control) => <Input {...control} maxLength={300} value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} />}
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" loading={pending}>
          Lançar
        </Button>
      </div>
    </form>
  );
}
