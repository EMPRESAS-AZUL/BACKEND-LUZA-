import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { listClientOptions } from "@/features/crm/clients/queries";
import { DealForm } from "@/features/crm/deals/components/deal-form";
import { listOpenLeadOptions } from "@/features/crm/leads/queries";
import { getDefaultPipelineOf, listOwnerOptions } from "@/features/crm/shared/lookups";
import { formatCode } from "@/lib/format";
import { uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Nova oportunidade" };

export default async function NewDealPage({ searchParams }: PageProps<"/crm/oportunidades/nova">) {
  const auth = await authorizePage("deals:create");
  if (!auth.allowed) return <AccessDenied permission="deals:create" />;
  const params = await searchParams;
  const canAssign = can(auth.user, "deals:view_all");
  const [clients, leads, pipeline, owners] = await Promise.all([
    listClientOptions(auth.user),
    listOpenLeadOptions(auth.user),
    getDefaultPipelineOf(auth.user),
    canAssign ? listOwnerOptions(auth.user) : Promise.resolve([]),
  ]);
  const openStages = (pipeline?.stages ?? []).filter((stage) => stage.kind === "OPEN");
  // Pré-seleção vinda da página do cliente ou do lead (somente se o registro estiver entre as opções do usuário).
  const clientId = uuidParam(params, "cliente");
  const leadId = uuidParam(params, "lead");

  return (
    <>
      <PageHeader
        title="Nova oportunidade"
        description="A oportunidade entra no pipeline padrão, na etapa escolhida."
        breadcrumbs={[{ label: "CRM" }, { label: "Oportunidades", href: "/crm/oportunidades" }, { label: "Nova" }]}
      />
      <Card className="max-w-3xl">
        <CardContent>
          <DealForm
            mode="create"
            owners={owners}
            canAssign={canAssign}
            clients={clients.map((client) => ({ id: client.id, name: `${client.name} (${formatCode("CL", client.number)})` }))}
            leads={leads.map((lead) => ({
              id: lead.id,
              name: `${lead.name}${lead.companyName ? ` — ${lead.companyName}` : ""} (${formatCode("LD", lead.number)})`,
            }))}
            openStages={openStages}
            defaults={{
              clientId: clients.some((client) => client.id === clientId) ? clientId : "",
              leadId: leads.some((lead) => lead.id === leadId) ? leadId : "",
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
