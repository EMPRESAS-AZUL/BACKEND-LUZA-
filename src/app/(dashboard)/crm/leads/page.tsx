import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, UserPlus } from "lucide-react";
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
import { listLeads } from "@/features/crm/leads/queries";
import { LEAD_STATUS, enumOptions } from "@/features/crm/shared/labels";
import { listOwnerOptions, listSourceOptions } from "@/features/crm/shared/lookups";
import { formatPhone } from "@/lib/br-documents";
import { formatCode, formatRelative } from "@/lib/format";
import { PAGE_SIZE, enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Leads" };

const STATUS_KEYS = Object.keys(LEAD_STATUS) as (keyof typeof LEAD_STATUS)[];

export default async function LeadsPage({ searchParams }: PageProps<"/crm/leads">) {
  const auth = await authorizePage("leads:read");
  if (!auth.allowed) return <AccessDenied permission="leads:read" />;
  const params = await searchParams;
  const filters = {
    q: stringParam(params, "q"),
    status: enumParam(params, "status", STATUS_KEYS),
    ownerId: uuidParam(params, "responsavel"),
    sourceId: uuidParam(params, "origem"),
    page: pageParam(params),
  };
  // Filtro por responsável só faz sentido para quem enxerga leads de toda a equipe.
  const seesAll = ownershipScope(auth.user, "leads") === null;
  const [{ items, total }, sources, owners] = await Promise.all([
    listLeads(auth.user, filters),
    listSourceOptions(auth.user),
    seesAll ? listOwnerOptions(auth.user) : Promise.resolve([]),
  ]);
  const filtered = Boolean(filters.q || filters.status || filters.ownerId || filters.sourceId);

  return (
    <>
      <PageHeader
        title="Leads"
        description={seesAll ? "Contatos interessados recebidos por todos os canais." : "Leads sob sua responsabilidade."}
        breadcrumbs={[{ label: "CRM" }, { label: "Leads" }]}
        actions={
          can(auth.user, "leads:create") ? (
            <Button asChild variant="primary">
              <Link href="/crm/leads/novo">
                <UserPlus /> Novo lead
              </Link>
            </Button>
          ) : null
        }
      />
      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar por nome, empresa, e-mail, telefone ou LD-123" />
          <SelectFilter param="status" label="Status" options={enumOptions(LEAD_STATUS)} />
          <SelectFilter param="origem" label="Origem" allLabel="Todas" options={sources.map((s) => ({ value: s.id, label: s.name }))} />
          {seesAll ? (
            <SelectFilter param="responsavel" label="Responsável" options={owners.map((o) => ({ value: o.id, label: o.name }))} />
          ) : null}
        </ListToolbar>
        {items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={filtered ? "Nenhum lead encontrado" : "Nenhum lead cadastrado"}
            description={filtered ? "Ajuste a busca ou os filtros." : "Cadastre o primeiro lead para iniciar o funil comercial."}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Lead</TH>
                <TH className="hidden md:table-cell">Contato</TH>
                <TH className="hidden lg:table-cell">Origem</TH>
                <TH className="hidden lg:table-cell">Responsável</TH>
                <TH>Status</TH>
                <TH className="hidden sm:table-cell">Recebido</TH>
              </tr>
            </THead>
            <TBody>
              {items.map((lead) => (
                <TR key={lead.id}>
                  <TD>
                    <Link href={`/crm/leads/${lead.id}`} className="block hover:underline">
                      <span className="block truncate font-medium">{lead.name}</span>
                      <span className="block truncate text-xs text-ink-3">
                        {formatCode("LD", lead.number)}
                        {lead.companyName ? ` · ${lead.companyName}` : ""}
                      </span>
                    </Link>
                  </TD>
                  <TD className="hidden text-ink-2 md:table-cell">
                    <span className="block truncate">{lead.email ?? "—"}</span>
                    {lead.phone ? <span className="block text-xs text-ink-3">{formatPhone(lead.phone)}</span> : null}
                  </TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{lead.source?.name ?? "—"}</TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{lead.owner?.name ?? "Sem responsável"}</TD>
                  <TD>
                    <Badge tone={LEAD_STATUS[lead.status].tone} dot>
                      {LEAD_STATUS[lead.status].label}
                    </Badge>
                  </TD>
                  <TD className="hidden text-ink-2 sm:table-cell">{formatRelative(lead.receivedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination path="/crm/leads" params={params} page={filters.page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
