import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pause, Play, Sparkles } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { setAgentStatusAction } from "@/features/org-agents/actions";
import { AgentConfigView } from "@/features/org-agents/components/agent-config-view";
import { EDIT_KIND_LABEL, ORG_AGENT_STATUS } from "@/features/org-agents/labels";
import { getOrganizationAgent } from "@/features/org-agents/queries";
import { formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/search-params";

export const metadata: Metadata = { title: "Agente" };

export default async function OrganizationAgentPage({ params }: PageProps<"/agentes/[id]">) {
  const auth = await authorizePage("org_agents:read");
  if (!auth.allowed) return <AccessDenied permission="org_agents:read" />;
  const { user } = auth;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const agent = await getOrganizationAgent(user, id);
  if (!agent) notFound();
  const status = ORG_AGENT_STATUS[agent.status];
  const canConfigure = can(user, "org_agents:configure");

  return (
    <>
      <PageHeader
        title={agent.displayName}
        breadcrumbs={[{ label: "Agentes", href: "/agentes" }, { label: agent.displayName }]}
        meta={<Badge tone={status.tone}>{status.label}</Badge>}
        description={`Baseada em ${agent.baseAgent.name}${agent.baseAgent.area ? ` (${agent.baseAgent.area})` : ""}. ${status.description}`}
        actions={
          <div className="flex gap-2">
            {canConfigure ? (
              agent.status === "ACTIVE" ? (
                <ActionButton action={setAgentStatusAction.bind(null, agent.id, "PAUSED")}>
                  <Pause /> Pausar
                </ActionButton>
              ) : (
                <ActionButton variant="primary" action={setAgentStatusAction.bind(null, agent.id, "ACTIVE")}>
                  <Play /> Ativar
                </ActionButton>
              )
            ) : null}
            {can(user, "ai_chat:use") ? (
              <Button asChild size="sm" variant="primary">
                <Link href={`/ia?agente=${agent.id}`}>
                  <Sparkles /> Editar no chat
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <Card>
          <CardHeader>
            <CardTitle>Configuração atual · versão {agent.version}</CardTitle>
          </CardHeader>
          <CardContent>
            <AgentConfigView config={agent.config} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Histórico de versões</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Versão</TH>
                  <TH>Alteração</TH>
                  <TH className="text-right">Créditos</TH>
                </TR>
              </THead>
              <TBody>
                {agent.revisions.map((revision) => (
                  <TR key={revision.id}>
                    <TD className="tabular">v{revision.version}</TD>
                    <TD>
                      <p className="text-sm text-ink">{revision.summary}</p>
                      <p className="text-xs text-ink-3">
                        {EDIT_KIND_LABEL[revision.kind]} · {revision.actor?.name ?? "Sistema"} · {formatDateTime(revision.createdAt)}
                      </p>
                    </TD>
                    <TD className="tabular text-right">{revision.creditsSpent || "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
