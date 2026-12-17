import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bot } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Button } from "@/components/ui/button";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { AgentChat } from "@/features/ai/components/agent-chat";
import { getChat } from "@/features/ai/service";
import { getCreditOverview } from "@/features/credits/queries";
import { listOrganizationAgents } from "@/features/org-agents/queries";
import { uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "IA" };

export default async function AiChatPage({ searchParams }: PageProps<"/ia">) {
  const auth = await authorizePage("ai_chat:use");
  if (!auth.allowed) return <AccessDenied permission="ai_chat:use" />;
  const { user } = auth;
  const params = await searchParams;
  const agents = await listOrganizationAgents(user);

  const header = (
    <PageHeader
      title="IA"
      breadcrumbs={[{ label: "IA" }, { label: "Chat das agentes" }]}
      description="Escolha uma agente contratada e ajuste o jeito dela atender. Edições básicas têm cota grátis por mês; as avançadas usam créditos."
    />
  );
  if (agents.length === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={Bot}
          title="Nenhuma agente contratada"
          description="Quando a sua empresa contratar uma agente, ela aparece aqui para ser configurada."
          action={
            can(user, "support:create") ? (
              <Button asChild variant="primary">
                <Link href="/suporte/novo">Falar com o suporte</Link>
              </Button>
            ) : null
          }
        />
      </>
    );
  }

  const selectedId = uuidParam(params, "agente") ?? agents[0]!.id;
  const [chat, overview] = await Promise.all([getChat(user, selectedId), getCreditOverview(user)]);
  if (!chat) notFound();

  return (
    <>
      {header}
      <AgentChat
        agents={agents.map((agent) => ({ id: agent.id, displayName: agent.displayName }))}
        agent={{
          id: chat.agent.id,
          displayName: chat.agent.displayName,
          baseName: chat.agent.baseAgent.name,
          version: chat.agent.version,
          config: chat.agent.config,
        }}
        messages={chat.messages.map((message) => ({ ...message, createdAt: message.createdAt.toISOString() }))}
        credits={{
          balance: overview.balance,
          freeRemaining: overview.freeRemaining,
          nextBasicCost: overview.nextBasicCost,
          advancedCost: overview.advancedCost,
        }}
        canBuy={can(user, "credits:purchase")}
      />
    </>
  );
}
