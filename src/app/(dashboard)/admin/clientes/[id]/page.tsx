import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { CREDIT_TX_TYPE } from "@/features/credits/labels";
import { ORG_AGENT_STATUS } from "@/features/org-agents/labels";
import { listContractableBaseAgents } from "@/features/org-agents/queries";
import { setCustomerOrganizationStatusAction, setCustomerUserStatusAction } from "@/features/organizations/actions";
import {
  AddCustomerUserDialog,
  ContractAgentForm,
  EditOrganizationForm,
  GrantCreditsForm,
  ResetCustomerPasswordButton,
} from "@/features/organizations/components/organization-forms";
import { getCustomerOrganization } from "@/features/organizations/queries";
import { formatDocument } from "@/lib/br-documents";
import { formatDateTime, formatRelative } from "@/lib/format";
import { isUuid } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Empresa cliente" };

export default async function CustomerPage({ params }: PageProps<"/admin/clientes/[id]">) {
  const auth = await authorizePage("platform_orgs:manage");
  if (!auth.allowed) return <AccessDenied permission="platform_orgs:manage" />;
  const { user } = auth;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const org = await getCustomerOrganization(id);
  if (!org) notFound();
  const contractable = await listContractableBaseAgents(org.id);
  const name = org.tradeName ?? org.name;
  const canCredits = can(user, "platform_credits:manage");

  return (
    <>
      <PageHeader
        title={name}
        breadcrumbs={[{ label: "Administração" }, { label: "Empresas clientes", href: "/admin/clientes" }, { label: name }]}
        meta={
          <div className="flex gap-1.5">
            {org.status === "ACTIVE" ? <Badge tone="success">Ativa</Badge> : <Badge tone="danger">Suspensa</Badge>}
            {org.onboardingCompletedAt ? <Badge tone="success">Quiz concluído</Badge> : <Badge tone="warning">Quiz pendente</Badge>}
          </div>
        }
        description={`${org.document ? formatDocument(org.document) : "Sem documento"} · ${org.knowledgeCount} informações na base de conhecimento · ${org.openTickets} chamado(s) em aberto`}
        actions={
          org.status === "ACTIVE" ? (
            <ActionButton
              variant="danger"
              action={setCustomerOrganizationStatusAction.bind(null, org.id, "SUSPENDED")}
              confirm={{
                title: `Suspender ${name}?`,
                description: "Todos os usuários da empresa perdem o acesso imediatamente e as sessões abertas são encerradas. Nenhum dado é apagado.",
                confirmLabel: "Suspender",
              }}
            >
              Suspender empresa
            </ActionButton>
          ) : (
            <ActionButton variant="primary" action={setCustomerOrganizationStatusAction.bind(null, org.id, "ACTIVE")}>
              Reativar empresa
            </ActionButton>
          )
        }
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Usuários</CardTitle>
            <AddCustomerUserDialog organizationId={org.id} />
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Pessoa</TH>
                  <TH>Último acesso</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {org.users.map((member) => (
                  <TR key={member.id} className={cn(member.status !== "ACTIVE" && "opacity-60")}>
                    <TD>
                      <p className="font-medium text-ink">{member.name}</p>
                      <p className="text-xs text-ink-3">
                        {member.email} · {member.roles.map((item) => item.role.name).join(", ")}
                      </p>
                      <div className="mt-1 flex gap-1">
                        {member.mustChangePassword ? <Badge tone="warning">Senha provisória</Badge> : null}
                        {member.status !== "ACTIVE" ? <Badge>Inativo</Badge> : null}
                      </div>
                    </TD>
                    <TD className="text-xs text-ink-2">{member.lastLoginAt ? formatRelative(member.lastLoginAt) : "Nunca entrou"}</TD>
                    <TD className="text-right whitespace-nowrap">
                      <ResetCustomerPasswordButton organizationId={org.id} userId={member.id} userName={member.name} />
                      <ActionButton
                        variant="ghost"
                        action={setCustomerUserStatusAction.bind(null, org.id, member.id, member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
                      >
                        {member.status === "ACTIVE" ? "Desativar" : "Reativar"}
                      </ActionButton>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Agentes contratadas</CardTitle>
              <CardDescription>Escolhidas do catálogo (cofre). O cliente ajusta cada uma pela aba IA.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {org.agents.length > 0 ? (
              <ul className="divide-y divide-line rounded-surface border border-line">
                {org.agents.map((agent) => (
                  <li key={agent.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span>
                      <span className="font-medium text-ink">{agent.displayName}</span>
                      <span className="text-ink-3">
                        {" "}
                        · {agent.baseAgent.name} · v{agent.version}
                      </span>
                    </span>
                    <Badge tone={ORG_AGENT_STATUS[agent.status].tone}>{ORG_AGENT_STATUS[agent.status].label}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-3">Nenhuma agente contratada.</p>
            )}
            <ContractAgentForm organizationId={org.id} agents={contractable} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Créditos · saldo {org.creditBalance}</CardTitle>
              <CardDescription>
                {org.freeEditsPerMonth === null ? "Cota grátis: regra geral da plataforma." : `Cota grátis desta empresa: ${org.freeEditsPerMonth} edições/mês.`}{" "}
                <Link href="/admin/creditos" className="underline">
                  Pedidos e pacotes
                </Link>
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {canCredits ? <GrantCreditsForm organizationId={org.id} /> : null}
            {org.transactions.length > 0 ? (
              <ul className="divide-y divide-line text-sm">
                {org.transactions.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-1.5">
                    <span>
                      {CREDIT_TX_TYPE[item.type]} · {item.description}
                      <span className="block text-xs text-ink-3">{formatDateTime(item.createdAt)}</span>
                    </span>
                    <span className={cn("tabular", item.amount < 0 ? "text-danger" : "text-success")}>
                      {item.amount > 0 ? `+${item.amount}` : item.amount}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dados da empresa</CardTitle>
          </CardHeader>
          <CardContent>
            <EditOrganizationForm
              organizationId={org.id}
              initial={{
                name: org.name,
                tradeName: org.tradeName ?? "",
                document: org.document ?? "",
                email: org.email ?? "",
                phone: org.phone ?? "",
                freeEditsPerMonth: org.freeEditsPerMonth === null ? "" : String(org.freeEditsPerMonth),
              }}
            />
            <p className="mt-3 text-xs text-ink-3">
              WhatsApp: {org.whatsappChannel?.status === "SETUP_REQUESTED" ? "conexão solicitada" : org.whatsappChannel?.status === "CONNECTED" ? "conectado" : "não conectado"}
              {org.onboardingCompletedAt
                ? ` · Quiz concluído por ${org.onboardingCompletedBy?.name ?? "—"} em ${formatDateTime(org.onboardingCompletedAt)}`
                : ""}
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
