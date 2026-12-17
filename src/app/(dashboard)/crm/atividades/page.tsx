import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CalendarPlus } from "lucide-react";
import { Pagination } from "@/components/data/pagination";
import { ListToolbar, SearchFilter, SelectFilter } from "@/components/data/list-toolbar";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can, ownershipScope } from "@/core/permissions/access";
import { ActivityList } from "@/features/crm/activities/components/activity-list";
import { ACTIVITY_TYPES } from "@/features/crm/activities/schemas";
import { ACTIVITY_VIEWS, getActivity, listActivities, type ActivityView } from "@/features/crm/activities/queries";
import { ACTIVITY_TYPE, enumOptions } from "@/features/crm/shared/labels";
import { listOwnerOptions } from "@/features/crm/shared/lookups";
import { cn } from "@/lib/utils";
import { PAGE_SIZE, enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Atividades" };

const VIEW_LABEL: Record<ActivityView, string> = {
  pendentes: "Pendentes",
  atrasadas: "Atrasadas",
  hoje: "Hoje",
  concluidas: "Concluídas e canceladas",
  todas: "Todas",
};

export default async function ActivitiesPage({ searchParams }: PageProps<"/crm/atividades">) {
  const auth = await authorizePage("activities:read");
  if (!auth.allowed) return <AccessDenied permission="activities:read" />;
  const params = await searchParams;
  const seesAll = ownershipScope(auth.user, "activities") === null;
  const filters = {
    view: enumParam(params, "filtro", ACTIVITY_VIEWS) ?? "pendentes",
    type: enumParam(params, "tipo", ACTIVITY_TYPES),
    ownerId: seesAll ? uuidParam(params, "responsavel") : undefined,
    q: stringParam(params, "q"),
    page: pageParam(params),
  };
  const highlightId = uuidParam(params, "atividade");
  const [{ items, total }, highlighted, owners] = await Promise.all([
    listActivities(auth.user, filters),
    highlightId ? getActivity(auth.user, highlightId) : Promise.resolve(null),
    listOwnerOptions(auth.user),
  ]);
  const permissions = {
    canUpdate: can(auth.user, "activities:update"),
    canDelete: can(auth.user, "activities:delete"),
    canAssign: can(auth.user, "activities:view_all"),
  };
  const highlightInList = highlighted ? items.some((item) => item.id === highlighted.id) : false;
  const filtered = Boolean(filters.type || filters.ownerId || filters.q);
  const viewHref = (view: ActivityView) => {
    const next = new URLSearchParams();
    next.set("filtro", view);
    if (filters.q) next.set("q", filters.q);
    if (filters.type) next.set("tipo", filters.type);
    if (filters.ownerId) next.set("responsavel", filters.ownerId);
    return `/crm/atividades?${next.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Atividades"
        description={seesAll ? "Ligações, reuniões, e-mails e tarefas da equipe." : "Suas ligações, reuniões, e-mails e tarefas."}
        breadcrumbs={[{ label: "CRM" }, { label: "Atividades" }]}
        actions={
          can(auth.user, "activities:create") ? (
            <Button asChild variant="primary">
              <Link href="/crm/atividades/nova">
                <CalendarPlus /> Nova atividade
              </Link>
            </Button>
          ) : null
        }
      />

      {highlighted && !highlightInList ? (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>Atividade selecionada</CardTitle>
          </CardHeader>
          <ActivityList items={[highlighted]} permissions={permissions} owners={owners} showLinks highlightId={highlighted.id} />
        </Card>
      ) : null}

      <nav aria-label="Visões de atividades" className="mb-3 flex flex-wrap gap-1">
        {ACTIVITY_VIEWS.map((view) => (
          <Link
            key={view}
            href={viewHref(view)}
            aria-current={filters.view === view ? "page" : undefined}
            className={cn(
              "rounded-control px-3 py-1.5 text-sm text-ink-2 transition-colors hover:bg-panel hover:text-ink motion-reduce:transition-none",
              filters.view === view && "bg-panel font-medium text-ink shadow-xs ring-1 ring-line",
            )}
          >
            {VIEW_LABEL[view]}
          </Link>
        ))}
      </nav>

      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar pelo assunto" />
          <SelectFilter param="tipo" label="Tipo" options={enumOptions(ACTIVITY_TYPE)} />
          {seesAll ? (
            <SelectFilter param="responsavel" label="Responsável" options={owners.map((o) => ({ value: o.id, label: o.name }))} />
          ) : null}
        </ListToolbar>
        {items.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title={filtered ? "Nenhuma atividade encontrada" : `Nenhuma atividade em "${VIEW_LABEL[filters.view]}"`}
            description={filtered ? "Ajuste a busca ou os filtros." : undefined}
          />
        ) : (
          <ActivityList items={items} permissions={permissions} owners={owners} showLinks highlightId={highlightId} />
        )}
        <Pagination path="/crm/atividades" params={params} page={filters.page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
