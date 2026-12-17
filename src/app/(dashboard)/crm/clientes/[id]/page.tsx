import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Target } from "lucide-react";
import { DetailList } from "@/components/data/detail-list";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { RecordActivityPanels } from "@/features/crm/activities/components/record-panels";
import { AddressesSection } from "@/features/crm/clients/components/addresses-section";
import { DeleteClientButton } from "@/features/crm/clients/components/client-actions";
import { ClientForm } from "@/features/crm/clients/components/client-form";
import { ContactsSection } from "@/features/crm/clients/components/contacts-section";
import { getClientDetail } from "@/features/crm/clients/queries";
import { Timeline } from "@/features/crm/shared/components/timeline";
import { CLIENT_STATUS, DEAL_STATUS, PERSON_TYPE } from "@/features/crm/shared/labels";
import { listOwnerOptions, listSegmentOptions, listSourceOptions } from "@/features/crm/shared/lookups";
import { listEntityTimeline } from "@/features/crm/shared/timeline";
import { formatDocument, formatPhone } from "@/lib/br-documents";
import { formatCode, formatCurrency, formatDateOnly, formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/search-params";

export const metadata: Metadata = { title: "Cliente" };

export default async function ClientDetailPage({ params }: PageProps<"/crm/clientes/[id]">) {
  const auth = await authorizePage("clients:read");
  if (!auth.allowed) return <AccessDenied permission="clients:read" />;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const client = await getClientDetail(auth.user, id);
  if (!client) notFound();

  const canEdit = can(auth.user, "clients:update");
  const [owners, sources, segments, timeline] = await Promise.all([
    listOwnerOptions(auth.user),
    canEdit ? listSourceOptions(auth.user, client.sourceId) : Promise.resolve([]),
    canEdit ? listSegmentOptions(auth.user, client.segmentId) : Promise.resolve([]),
    listEntityTimeline(auth.user, { entityType: "client", entityId: client.id }),
  ]);
  const displayName = client.tradeName || client.name;

  return (
    <>
      <PageHeader
        title={displayName}
        description={[formatCode("CL", client.number), PERSON_TYPE[client.type].label, client.tradeName ? client.name : null]
          .filter(Boolean)
          .join(" · ")}
        breadcrumbs={[{ label: "CRM" }, { label: "Clientes", href: "/crm/clientes" }, { label: displayName }]}
        meta={
          <Badge tone={CLIENT_STATUS[client.status].tone} dot>
            {CLIENT_STATUS[client.status].label}
          </Badge>
        }
        actions={can(auth.user, "clients:delete") ? <DeleteClientButton clientId={client.id} name={displayName} /> : null}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Dados cadastrais</CardTitle>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <ClientForm
                  key={client.updatedAt.toISOString()}
                  mode="edit"
                  clientId={client.id}
                  owners={owners}
                  sources={sources}
                  segments={segments}
                  defaults={{
                    type: client.type,
                    name: client.name,
                    tradeName: client.tradeName ?? "",
                    document: client.document ?? "",
                    email: client.email ?? "",
                    phone: client.phone ?? "",
                    whatsapp: client.whatsapp ?? "",
                    website: client.website ?? "",
                    segmentId: client.segmentId ?? "",
                    sourceId: client.sourceId ?? "",
                    ownerId: client.ownerId ?? "",
                    status: client.status,
                    notes: client.notes ?? "",
                  }}
                />
              ) : (
                <DetailList
                  columns={2}
                  items={[
                    { label: client.type === "COMPANY" ? "CNPJ" : "CPF", value: client.document ? formatDocument(client.document) : null },
                    { label: "E-mail", value: client.email },
                    { label: "Telefone", value: client.phone ? formatPhone(client.phone) : null },
                    { label: "WhatsApp", value: client.whatsapp ? formatPhone(client.whatsapp) : null },
                    { label: "Site", value: client.website },
                    { label: "Segmento", value: client.segment?.name },
                    { label: "Observações", value: client.notes, wide: true },
                  ]}
                />
              )}
            </CardContent>
          </Card>
          <ContactsSection clientId={client.id} contacts={client.contacts} canEdit={canEdit} />
          <AddressesSection clientId={client.id} addresses={client.addresses} canEdit={canEdit} />
          <RecordActivityPanels actor={auth.user} target={{ clientId: client.id }} owners={owners} />
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Resumo</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                items={[
                  { label: "Responsável pela conta", value: client.owner?.name ?? "Sem responsável" },
                  { label: "Origem", value: client.source?.name },
                  { label: "Cliente desde", value: formatDateOnly(client.createdAt) },
                  { label: "Cadastrado por", value: client.createdBy.name },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle>Oportunidades</CardTitle>
              {can(auth.user, "deals:create") ? (
                <Button asChild size="sm">
                  <Link href={`/crm/oportunidades/nova?cliente=${client.id}`} aria-label="Nova oportunidade">
                    <Plus /> Nova
                  </Link>
                </Button>
              ) : null}
            </CardHeader>
            {client.deals.length === 0 ? (
              <EmptyState compact icon={Target} title="Nenhuma oportunidade" />
            ) : (
              <ul className="divide-y divide-line-soft">
                {client.deals.map((deal) => (
                  <li key={deal.id}>
                    <Link href={`/crm/oportunidades/${deal.id}`} className="block px-5 py-3 hover:bg-panel-2">
                      <span className="block truncate text-sm font-medium text-ink">{deal.title}</span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                        {formatCurrency(deal.value.toString())} · {deal.stage.name}
                        <Badge tone={DEAL_STATUS[deal.status].tone}>{DEAL_STATUS[deal.status].label}</Badge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {client.originLeads.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Leads de origem</CardTitle>
              </CardHeader>
              <ul className="divide-y divide-line-soft">
                {client.originLeads.map((lead) => (
                  <li key={lead.id}>
                    <Link href={`/crm/leads/${lead.id}`} className="block px-5 py-3 hover:bg-panel-2">
                      <span className="block truncate text-sm font-medium text-ink">{lead.name}</span>
                      <span className="text-xs text-ink-3">
                        {formatCode("LD", lead.number)}
                        {lead.convertedAt ? ` · convertido em ${formatDateTime(lead.convertedAt)}` : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Histórico</CardTitle>
            </CardHeader>
            <Timeline events={timeline} />
          </Card>
        </aside>
      </div>
    </>
  );
}
