import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { ActivityForm } from "@/features/crm/activities/components/activity-form";
import { listClientOptions } from "@/features/crm/clients/queries";
import { listOpenDealOptions } from "@/features/crm/deals/queries";
import { listOpenLeadOptions } from "@/features/crm/leads/queries";
import { listOwnerOptions } from "@/features/crm/shared/lookups";
import { formatCode } from "@/lib/format";

export const metadata: Metadata = { title: "Nova atividade" };

export default async function NewActivityPage() {
  const auth = await authorizePage("activities:create");
  if (!auth.allowed) return <AccessDenied permission="activities:create" />;
  const canAssign = can(auth.user, "activities:view_all");
  const [leads, clients, deals, owners] = await Promise.all([
    can(auth.user, "leads:read") ? listOpenLeadOptions(auth.user) : Promise.resolve([]),
    can(auth.user, "clients:read") ? listClientOptions(auth.user) : Promise.resolve([]),
    can(auth.user, "deals:read") ? listOpenDealOptions(auth.user) : Promise.resolve([]),
    canAssign ? listOwnerOptions(auth.user) : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="Nova atividade"
        description="Registre uma ligação, reunião, e-mail, follow-up ou tarefa. O vínculo com lead, cliente ou oportunidade é opcional."
        breadcrumbs={[{ label: "CRM" }, { label: "Atividades", href: "/crm/atividades" }, { label: "Nova" }]}
      />
      <Card className="max-w-3xl">
        <CardContent>
          <ActivityForm
            mode="create"
            owners={owners}
            canAssign={canAssign}
            redirectToList
            linkOptions={{
              leads: leads.map((lead) => ({ id: lead.id, name: `${lead.name} (${formatCode("LD", lead.number)})` })),
              clients: clients.map((client) => ({ id: client.id, name: `${client.name} (${formatCode("CL", client.number)})` })),
              deals: deals.map((deal) => ({ id: deal.id, name: `${deal.title} (${formatCode("OP", deal.number)})` })),
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
