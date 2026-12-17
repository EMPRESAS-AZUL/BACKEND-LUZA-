import type { Metadata } from "next";
import Link from "next/link";
import { KanbanSquare, Plus, Target } from "lucide-react";
import { Pagination } from "@/components/data/pagination";
import { ListToolbar, SearchFilter, SelectFilter } from "@/components/data/list-toolbar";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can, ownershipScope } from "@/core/permissions/access";
import { listDeals } from "@/features/crm/deals/queries";
import { DEAL_STATUS, enumOptions, stageDotClass } from "@/features/crm/shared/labels";
import { getDefaultPipelineOf, listOwnerOptions } from "@/features/crm/shared/lookups";
import { formatCode, formatCurrency, formatDateOnly, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PAGE_SIZE, enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Oportunidades" };

export default async function DealsPage({ searchParams }: PageProps<"/crm/oportunidades">) {
  const auth = await authorizePage("deals:read");
  if (!auth.allowed) return <AccessDenied permission="deals:read" />;
  const params = await searchParams;
  const seesAll = ownershipScope(auth.user, "deals") === null;
  const filters = {
    q: stringParam(params, "q"),
    status: enumParam(params, "status", ["OPEN", "WON", "LOST"] as const),
    stageId: uuidParam(params, "etapa"),
    ownerId: seesAll ? uuidParam(params, "responsavel") : undefined,
    page: pageParam(params),
  };
  const [{ items, total, totalValue }, pipeline, owners] = await Promise.all([
    listDeals(auth.user, filters),
    getDefaultPipelineOf(auth.user),
    seesAll ? listOwnerOptions(auth.user) : Promise.resolve([]),
  ]);
  const filtered = Boolean(filters.q || filters.status || filters.stageId || filters.ownerId);

  return (
    <>
      <PageHeader
        title="Oportunidades"
        description={`${formatNumber(total)} ${total === 1 ? "oportunidade" : "oportunidades"} · ${formatCurrency(totalValue)}${filtered ? " no filtro" : ""}`}
        breadcrumbs={[{ label: "CRM" }, { label: "Oportunidades" }]}
        actions={
          <>
            <Button asChild>
              <Link href="/crm/pipeline">
                <KanbanSquare /> Ver pipeline
              </Link>
            </Button>
            {can(auth.user, "deals:create") ? (
              <Button asChild variant="primary">
                <Link href="/crm/oportunidades/nova">
                  <Plus /> Nova oportunidade
                </Link>
              </Button>
            ) : null}
          </>
        }
      />
      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar por título, cliente, lead ou OP-123" />
          <SelectFilter param="status" label="Situação" options={enumOptions(DEAL_STATUS)} />
          <SelectFilter param="etapa" label="Etapa" allLabel="Todas" options={(pipeline?.stages ?? []).map((s) => ({ value: s.id, label: s.name }))} />
          {seesAll ? (
            <SelectFilter param="responsavel" label="Responsável" options={owners.map((o) => ({ value: o.id, label: o.name }))} />
          ) : null}
        </ListToolbar>
        {items.length === 0 ? (
          <EmptyState
            icon={Target}
            title={filtered ? "Nenhuma oportunidade encontrada" : "Nenhuma oportunidade cadastrada"}
            description={filtered ? "Ajuste a busca ou os filtros." : "Crie uma oportunidade ou converta um lead qualificado."}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Oportunidade</TH>
                <TH className="hidden md:table-cell">Etapa</TH>
                <TH className="text-right">Valor</TH>
                <TH className="hidden lg:table-cell">Responsável</TH>
                <TH className="hidden lg:table-cell">Previsão</TH>
                <TH>Situação</TH>
              </tr>
            </THead>
            <TBody>
              {items.map((deal) => (
                <TR key={deal.id}>
                  <TD>
                    <Link href={`/crm/oportunidades/${deal.id}`} className="block hover:underline">
                      <span className="block truncate font-medium">{deal.title}</span>
                      <span className="block truncate text-xs text-ink-3">
                        {formatCode("OP", deal.number)}
                        {deal.client ? ` · ${deal.client.name}` : deal.lead ? ` · ${deal.lead.name} (lead)` : ""}
                      </span>
                    </Link>
                  </TD>
                  <TD className="hidden md:table-cell">
                    <span className="inline-flex items-center gap-2 text-ink-2">
                      <span aria-hidden className={cn("size-2 rounded-full", stageDotClass(deal.stage.color))} />
                      {deal.stage.name}
                    </span>
                  </TD>
                  <TD className="text-right tabular-nums">{formatCurrency(deal.value.toString())}</TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{deal.owner?.name ?? "—"}</TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{formatDateOnly(deal.expectedCloseDate)}</TD>
                  <TD>
                    <Badge tone={DEAL_STATUS[deal.status].tone} dot>
                      {DEAL_STATUS[deal.status].label}
                    </Badge>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination path="/crm/oportunidades" params={params} page={filters.page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
