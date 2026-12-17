import type { Metadata } from "next";
import Link from "next/link";
import { KanbanSquare, List, Plus } from "lucide-react";
import { ListToolbar, SearchFilter, SelectFilter } from "@/components/data/list-toolbar";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can, ownershipScope } from "@/core/permissions/access";
import { KanbanBoard } from "@/features/crm/deals/components/kanban-board";
import { CLOSED_COLUMN_DAYS, getKanban } from "@/features/crm/deals/queries";
import { listOwnerOptions } from "@/features/crm/shared/lookups";
import { formatCurrency, formatNumber } from "@/lib/format";
import { stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: PageProps<"/crm/pipeline">) {
  const auth = await authorizePage("deals:read");
  if (!auth.allowed) return <AccessDenied permission="deals:read" />;
  const params = await searchParams;
  const seesAll = ownershipScope(auth.user, "deals") === null;
  const filters = { q: stringParam(params, "q"), ownerId: seesAll ? uuidParam(params, "responsavel") : undefined };
  const [kanban, owners] = await Promise.all([getKanban(auth.user, filters), seesAll ? listOwnerOptions(auth.user) : Promise.resolve([])]);

  const openColumns = kanban?.columns.filter((column) => column.kind === "OPEN") ?? [];
  const openCount = openColumns.reduce((sum, column) => sum + column.deals.length, 0);
  const openTotal = openColumns.reduce((sum, column) => sum + column.total, 0);

  return (
    <>
      <PageHeader
        title="Pipeline"
        description={
          kanban
            ? `${kanban.name} · ${formatNumber(openCount)} em andamento · ${formatCurrency(openTotal)}`
            : "Funil de vendas por etapa."
        }
        breadcrumbs={[{ label: "CRM" }, { label: "Pipeline" }]}
        actions={
          <>
            <Button asChild>
              <Link href="/crm/oportunidades">
                <List /> Ver em lista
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
      {!kanban ? (
        <Card>
          <EmptyState
            icon={KanbanSquare}
            title="Nenhum pipeline ativo"
            description="Defina um pipeline padrão com etapas em andamento, de ganho e de perda."
            action={
              can(auth.user, "crm_settings:manage") ? (
                <Button asChild>
                  <Link href="/configuracoes/crm">Configurar etapas</Link>
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <Card className="mb-3">
            <ListToolbar className="border-b-0">
              <SearchFilter placeholder="Buscar por título, cliente, lead ou OP-123" />
              {seesAll ? (
                <SelectFilter param="responsavel" label="Responsável" options={owners.map((o) => ({ value: o.id, label: o.name }))} />
              ) : null}
            </ListToolbar>
          </Card>
          <KanbanBoard columns={kanban.columns} canMove={can(auth.user, "deals:update")} closedDays={CLOSED_COLUMN_DAYS} />
        </>
      )}
    </>
  );
}
