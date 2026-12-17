import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessageCircle, Sparkles } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { ORG_AGENT_STATUS } from "@/features/org-agents/labels";
import { listOrganizationAgents } from "@/features/org-agents/queries";
import { formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Minhas agentes" };

export default async function OrganizationAgentsPage() {
  const auth = await authorizePage("org_agents:read");
  if (!auth.allowed) return <AccessDenied permission="org_agents:read" />;
  const { user } = auth;
  const agents = await listOrganizationAgents(user);
  const customer = user.organization.kind === "CUSTOMER";

  return (
    <>
      <PageHeader
        title="Minhas agentes"
        breadcrumbs={[{ label: "Agentes" }]}
        description="Agentes de IA contratadas pela sua empresa. Cada uma usa a base de conhecimento da empresa e a configuração definida por vocês."
      />
      {agents.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="Nenhuma agente contratada ainda"
          description={
            customer
              ? "Fale com a equipe Azul pelo Suporte para contratar sua primeira agente."
              : "A equipe Azul contrata agentes para as empresas clientes em Administração > Empresas clientes."
          }
          action={
            customer && can(user, "support:create") ? (
              <Button asChild variant="primary">
                <Link href="/suporte/novo">Falar com o suporte</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => {
            const status = ORG_AGENT_STATUS[agent.status];
            return (
              <Card key={agent.id}>
                <CardHeader>
                  <div className="min-w-0">
                    <CardTitle>
                      <Link href={`/agentes/${agent.id}`} className="hover:underline">
                        {agent.displayName}
                      </Link>
                    </CardTitle>
                    <CardDescription>
                      {agent.baseAgent.name}
                      {agent.baseAgent.area ? ` · ${agent.baseAgent.area}` : ""}
                    </CardDescription>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {agent.purpose ? <p className="text-sm text-ink-2">{agent.purpose}</p> : null}
                  <div className="flex flex-wrap gap-2 text-xs text-ink-3">
                    <span>Versão {agent.version}</span>
                    <span>·</span>
                    <span>Alterada {formatRelative(agent.updatedAt)}</span>
                    {agent.whatsappEnabled ? (
                      <Badge tone="info">
                        <MessageCircle className="size-3" /> WhatsApp
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex gap-2">
                    <Button asChild size="sm">
                      <Link href={`/agentes/${agent.id}`}>Detalhes</Link>
                    </Button>
                    {can(user, "ai_chat:use") ? (
                      <Button asChild size="sm" variant="primary">
                        <Link href={`/ia?agente=${agent.id}`}>
                          <Sparkles /> Editar no chat
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
