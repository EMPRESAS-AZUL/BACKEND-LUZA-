import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { DetailList } from "@/components/data/detail-list";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { RecordActivityPanels } from "@/features/crm/activities/components/record-panels";
import { DealStageSelect, DeleteDealButton } from "@/features/crm/deals/components/deal-actions";
import { DealForm } from "@/features/crm/deals/components/deal-form";
import { getDealDetail } from "@/features/crm/deals/queries";
import { Timeline } from "@/features/crm/shared/components/timeline";
import { DEAL_STATUS } from "@/features/crm/shared/labels";
import { getDefaultPipelineOf, listOwnerOptions } from "@/features/crm/shared/lookups";
import { listEntityTimeline } from "@/features/crm/shared/timeline";
import { formatCode, formatCurrency, formatDateOnly, formatDateTime, toDateInputValue } from "@/lib/format";
import { isUuid } from "@/lib/search-params";

export const metadata: Metadata = { title: "Oportunidade" };

export default async function DealDetailPage({ params }: PageProps<"/crm/oportunidades/[id]">) {
  const auth = await authorizePage("deals:read");
  if (!auth.allowed) return <AccessDenied permission="deals:read" />;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const deal = await getDealDetail(auth.user, id);
  if (!deal) notFound();

  const canEdit = can(auth.user, "deals:update");
  const canAssign = can(auth.user, "deals:view_all");
  const [owners, pipeline, timeline] = await Promise.all([
    listOwnerOptions(auth.user),
    canEdit ? getDefaultPipelineOf(auth.user) : Promise.resolve(null),
    listEntityTimeline(auth.user, { entityType: "deal", entityId: deal.id }),
  ]);
  // A troca de etapa usa as etapas ativas do pipeline da própria oportunidade.
  // Os formulários de edição usam `key={updatedAt}` para recarregar os valores após mudanças feitas fora deles.
  const stages = pipeline && pipeline.id === deal.pipelineId ? pipeline.stages : [];
  const value = Number(deal.value);

  return (
    <>
      <PageHeader
        title={deal.title}
        description={[formatCode("OP", deal.number), deal.client?.name ?? (deal.lead ? `${deal.lead.name} (lead)` : null)].filter(Boolean).join(" · ")}
        breadcrumbs={[{ label: "CRM" }, { label: "Oportunidades", href: "/crm/oportunidades" }, { label: deal.title }]}
        meta={
          <Badge tone={DEAL_STATUS[deal.status].tone} dot>
            {DEAL_STATUS[deal.status].label}
          </Badge>
        }
        actions={
          <>
            {canEdit && stages.length > 0 ? <DealStageSelect dealId={deal.id} stageId={deal.stage.id} stages={stages} /> : null}
            {can(auth.user, "deals:delete") ? <DeleteDealButton dealId={deal.id} title={deal.title} /> : null}
          </>
        }
      />

      {deal.status === "WON" ? (
        <div className="mb-4 flex items-center gap-3 rounded-surface border border-success/30 bg-success/5 px-4 py-3 text-sm text-ink-2">
          <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
          Ganha em {formatDateTime(deal.closedAt)}.
        </div>
      ) : null}
      {deal.status === "LOST" ? (
        <div className="mb-4 flex items-start gap-3 rounded-surface border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-ink-2">
          <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          <p>
            Perdida em {formatDateTime(deal.closedAt)}.{deal.lostReason ? <> Motivo: {deal.lostReason}</> : null}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Dados da oportunidade</CardTitle>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <DealForm
                  key={deal.updatedAt.toISOString()}
                  mode="edit"
                  dealId={deal.id}
                  owners={owners}
                  canAssign={canAssign}
                  defaults={{
                    title: deal.title,
                    ownerId: deal.ownerId ?? "",
                    productInterest: deal.productInterest ?? "",
                    value: value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    probability: String(deal.probability),
                    expectedCloseDate: toDateInputValue(deal.expectedCloseDate),
                    description: deal.description ?? "",
                  }}
                />
              ) : (
                <DetailList
                  columns={2}
                  items={[
                    { label: "Produto ou agente de interesse", value: deal.productInterest },
                    { label: "Valor estimado", value: formatCurrency(value) },
                    { label: "Probabilidade", value: `${deal.probability}%` },
                    { label: "Previsão de fechamento", value: formatDateOnly(deal.expectedCloseDate) },
                    { label: "Descrição", value: deal.description, wide: true },
                  ]}
                />
              )}
            </CardContent>
          </Card>
          <RecordActivityPanels actor={auth.user} target={{ dealId: deal.id }} owners={owners} />
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Resumo</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                items={[
                  {
                    label: deal.client ? "Cliente" : "Lead",
                    value: deal.client ? (
                      <Link href={`/crm/clientes/${deal.client.id}`} className="text-info hover:underline">
                        {deal.client.name}
                      </Link>
                    ) : deal.lead ? (
                      <Link href={`/crm/leads/${deal.lead.id}`} className="text-info hover:underline">
                        {deal.lead.name}
                      </Link>
                    ) : null,
                  },
                  { label: "Etapa", value: `${deal.stage.name} · desde ${formatDateTime(deal.stageEnteredAt)}` },
                  { label: "Valor ponderado", value: `${formatCurrency((value * deal.probability) / 100)} (${deal.probability}%)` },
                  { label: "Responsável", value: deal.owner?.name ?? "Sem responsável" },
                  { label: "Criada por", value: `${deal.createdBy.name} em ${formatDateOnly(deal.createdAt)}` },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Movimentação no pipeline</CardTitle>
            </CardHeader>
            <ol className="flex flex-col gap-3 px-5 py-4 text-sm">
              {deal.stageChanges.map((change) => (
                <li key={change.id}>
                  <p className="text-ink">{change.fromStage ? `${change.fromStage.name} → ${change.toStage.name}` : `Entrada em ${change.toStage.name}`}</p>
                  <p className="text-xs text-ink-3">
                    {change.changedBy?.name ?? "Sistema"} · {formatDateTime(change.changedAt)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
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
