import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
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
import { can } from "@/core/permissions/access";
import { listClients } from "@/features/crm/clients/queries";
import { CLIENT_STATUS, PERSON_TYPE, enumOptions } from "@/features/crm/shared/labels";
import { listSegmentOptions } from "@/features/crm/shared/lookups";
import { formatDocument } from "@/lib/br-documents";
import { formatCode } from "@/lib/format";
import { PAGE_SIZE, enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientsPage({ searchParams }: PageProps<"/crm/clientes">) {
  const auth = await authorizePage("clients:read");
  if (!auth.allowed) return <AccessDenied permission="clients:read" />;
  const params = await searchParams;
  const filters = {
    q: stringParam(params, "q"),
    type: enumParam(params, "tipo", ["INDIVIDUAL", "COMPANY"] as const),
    status: enumParam(params, "status", ["ACTIVE", "INACTIVE"] as const),
    segmentId: uuidParam(params, "segmento"),
    page: pageParam(params),
  };
  const [{ items, total }, segments] = await Promise.all([listClients(auth.user, filters), listSegmentOptions(auth.user)]);
  const filtered = Boolean(filters.q || filters.type || filters.status || filters.segmentId);

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Pessoas físicas e jurídicas atendidas pela LuzIA."
        breadcrumbs={[{ label: "CRM" }, { label: "Clientes" }]}
        actions={
          can(auth.user, "clients:create") ? (
            <Button asChild variant="primary">
              <Link href="/crm/clientes/novo">
                <Plus /> Novo cliente
              </Link>
            </Button>
          ) : null
        }
      />
      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar por nome, fantasia, e-mail, CPF/CNPJ ou CL-123" />
          <SelectFilter param="tipo" label="Tipo" options={enumOptions(PERSON_TYPE)} />
          <SelectFilter param="status" label="Status" options={enumOptions(CLIENT_STATUS)} />
          <SelectFilter param="segmento" label="Segmento" options={segments.map((s) => ({ value: s.id, label: s.name }))} />
        </ListToolbar>
        {items.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={filtered ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
            description={filtered ? "Ajuste a busca ou os filtros." : "Clientes são cadastrados diretamente ou pela conversão de leads."}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Cliente</TH>
                <TH className="hidden md:table-cell">Documento</TH>
                <TH className="hidden lg:table-cell">Segmento</TH>
                <TH className="hidden lg:table-cell">Responsável</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <TBody>
              {items.map((client) => (
                <TR key={client.id}>
                  <TD>
                    <Link href={`/crm/clientes/${client.id}`} className="block hover:underline">
                      <span className="block truncate font-medium">{client.tradeName || client.name}</span>
                      <span className="block truncate text-xs text-ink-3">
                        {formatCode("CL", client.number)} · {PERSON_TYPE[client.type].short}
                        {client.tradeName ? ` · ${client.name}` : ""}
                      </span>
                    </Link>
                  </TD>
                  <TD className="hidden text-ink-2 tabular-nums md:table-cell">{client.document ? formatDocument(client.document) : "—"}</TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{client.segment?.name ?? "—"}</TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{client.owner?.name ?? "—"}</TD>
                  <TD>
                    <Badge tone={CLIENT_STATUS[client.status].tone} dot>
                      {CLIENT_STATUS[client.status].label}
                    </Badge>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination path="/crm/clientes" params={params} page={filters.page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
