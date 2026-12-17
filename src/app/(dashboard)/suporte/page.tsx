import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy, Plus } from "lucide-react";
import { Pagination } from "@/components/data/pagination";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { SLA_STATE, TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS, TICKET_STATUS_VALUES } from "@/features/support/labels";
import { listTickets } from "@/features/support/queries";
import { slaState } from "@/features/support/sla";
import { formatCode, formatDateTime, formatRelative } from "@/lib/format";
import { PAGE_SIZE, buildHref, enumParam, pageParam, stringParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Suporte" };

const FILTERS = ["abertos", ...TICKET_STATUS_VALUES] as const;

export default async function SupportPage({ searchParams }: PageProps<"/suporte">) {
  const auth = await authorizePage("support:read");
  if (!auth.allowed) return <AccessDenied permission="support:read" />;
  const { user } = auth;
  const params = await searchParams;
  const page = pageParam(params);
  const status = enumParam(params, "status", FILTERS) ?? (params.status === "todos" ? undefined : "abertos");
  const q = stringParam(params, "q");
  const { items, total, staff } = await listTickets(user, { status, q, page });
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Suporte"
        breadcrumbs={[{ label: "Suporte" }, { label: "Chamados" }]}
        description={
          staff
            ? "Chamados de todas as empresas clientes, ordenados pelo prazo de resolução."
            : "Fale com a equipe Azul. Acompanhe aqui as respostas e os prazos de cada chamado."
        }
        actions={
          can(user, "support:create") ? (
            <Button asChild variant="primary">
              <Link href="/suporte/novo">
                <Plus /> Abrir chamado
              </Link>
            </Button>
          ) : null
        }
      />
      <nav aria-label="Filtro de status" className="mb-3 flex flex-wrap gap-1.5">
        {[{ key: "abertos", label: "Em aberto" }, ...TICKET_STATUS_VALUES.map((key) => ({ key, label: TICKET_STATUS[key].label })), { key: "todos", label: "Todos" }].map(
          (filter) => {
            const active = (status ?? "todos") === filter.key;
            return (
              <Link
                key={filter.key}
                href={buildHref("/suporte", params, { status: filter.key, pagina: undefined })}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  active ? "border-navy bg-navy text-on-navy" : "border-line bg-panel text-ink-2 hover:bg-panel-2",
                )}
              >
                {filter.label}
              </Link>
            );
          },
        )}
      </nav>
      {items.length === 0 ? (
        <EmptyState icon={LifeBuoy} title="Nenhum chamado" description="Quando houver chamados neste filtro, eles aparecem aqui." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Chamado</TH>
                  {staff ? <TH>Empresa</TH> : null}
                  <TH>Prioridade</TH>
                  <TH>Status</TH>
                  <TH>Prazo</TH>
                  <TH>Atualizado</TH>
                </TR>
              </THead>
              <TBody>
                {items.map((ticket) => {
                  const sla = slaState({ dueAt: ticket.resolutionDueAt, doneAt: ticket.resolvedAt, startedAt: ticket.createdAt, now });
                  return (
                    <TR key={ticket.id}>
                      <TD>
                        <Link href={`/suporte/${ticket.id}`} className="font-medium text-ink hover:underline">
                          {ticket.subject}
                        </Link>
                        <p className="text-xs text-ink-3">
                          {formatCode("CH", ticket.number)} · {TICKET_CATEGORY[ticket.category]} · {ticket.requester.name}
                        </p>
                      </TD>
                      {staff ? <TD>{ticket.organization.tradeName ?? ticket.organization.name}</TD> : null}
                      <TD>
                        <Badge tone={TICKET_PRIORITY[ticket.priority].tone}>{TICKET_PRIORITY[ticket.priority].label}</Badge>
                      </TD>
                      <TD>
                        <Badge tone={TICKET_STATUS[ticket.status].tone}>{TICKET_STATUS[ticket.status].label}</Badge>
                      </TD>
                      <TD>
                        <Badge tone={SLA_STATE[sla].tone}>{SLA_STATE[sla].label}</Badge>
                        <p className="text-xs text-ink-3">{formatDateTime(ticket.resolutionDueAt)}</p>
                      </TD>
                      <TD className="text-xs text-ink-2">{formatRelative(ticket.updatedAt, now)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <Pagination path="/suporte" params={params} page={page} pageSize={PAGE_SIZE} total={total} />
    </>
  );
}
