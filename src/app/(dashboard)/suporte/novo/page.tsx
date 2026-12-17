import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { listOrganizationAgents } from "@/features/org-agents/queries";
import { NewTicketForm } from "@/features/support/components/ticket-forms";
import { SLA_HOURS } from "@/features/support/sla";

export const metadata: Metadata = { title: "Abrir chamado" };

export default async function NewTicketPage() {
  const auth = await authorizePage("support:create");
  if (!auth.allowed) return <AccessDenied permission="support:create" />;
  const agents = await listOrganizationAgents(auth.user);
  return (
    <>
      <PageHeader
        title="Abrir chamado"
        breadcrumbs={[{ label: "Suporte", href: "/suporte" }, { label: "Abrir chamado" }]}
        description={`Prazo de primeira resposta: urgente ${SLA_HOURS.URGENT.firstResponse}h, alta ${SLA_HOURS.HIGH.firstResponse}h, média ${SLA_HOURS.MEDIUM.firstResponse}h, baixa ${SLA_HOURS.LOW.firstResponse}h.`}
      />
      <Card className="max-w-3xl">
        <CardContent>
          <NewTicketForm agents={agents.map((agent) => ({ id: agent.id, displayName: agent.displayName }))} />
        </CardContent>
      </Card>
    </>
  );
}
