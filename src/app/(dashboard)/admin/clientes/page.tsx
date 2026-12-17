import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { Pagination } from "@/components/data/pagination";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { getPlatformOverview, listCustomerOrganizations } from "@/features/organizations/queries";
import { formatDocument } from "@/lib/br-documents";
import { formatDate } from "@/lib/format";
import { PAGE_SIZE, enumParam, pageParam, stringParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Empresas clientes" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/clientes">) {
  const auth = await authorizePage("platform_orgs:manage");
  if (!auth.allowed) return <AccessDenied permission="platform_orgs:manage" />;
  const params = await searchParams;
  const page = pageParam(params);
  const filters = {
    q: stringParam(params, "q"),
    status: enumParam(params, "status", ["ACTIVE", "SUSPENDED"] as const),
    onboarding: enumParam(params, "onboarding", ["pendente", "concluido"] as const),
    page,
  };
  const [{ items, total }, overview] = await Promise.all([listCustomerOrganizations(filters), getPlatformOverview()]);

  const tiles = [
    { label: "Empresas ativas", value: overview.customers },
    { label: "Quiz pendente", value: overview.pendingOnboarding },
    { label: "Pedidos de créditos", value: overview.pendingOrders, href: "/admin/creditos" },
    { label: "Chamados em aberto", value: overview.openTickets, href: "/suporte" },
  ];

  return (
    <>
      <PageHeader
        title="Empresas clientes"
        breadcrumbs={[{ label: "Administração" }, { label: "Empresas clientes" }]}
        description="Microempresas atendidas pela Azul. Cada uma tem dados, agentes, base de conhecimento e créditos separados."
        actions={
          <Button asChild variant="primary">
            <Link href="/admin/clientes/novo">
              <Plus /> Nova empresa
            </Link>
          </Button>
        }
      />
      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => {
          const body = (
            <Card>
              <CardContent>
                <p className="text-xs text-ink-2">{tile.label}</p>
                <p className="tabular text-2xl font-semibold text-ink">{tile.value}</p>
              </CardContent>
            </Card>
          );
          return tile.href ? (
            <Link key={tile.label} href={tile.href}>
              {body}
            </Link>
          ) : (
            <div key={tile.label}>{body}</div>
          );
        })}
      </section>
      <form className="mb-3 flex gap-2" action="/admin/clientes">
        <input
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder="Buscar por nome ou documento"
          className="h-9 w-full max-w-sm rounded-control border border-line bg-panel px-3 text-sm"
        />
        <Button type="submit">Buscar</Button>
      </form>
      {items.length === 0 ? (
        <EmptyState icon={Building2} title="Nenhuma empresa encontrada" description="Cadastre a primeira empresa cliente." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Empresa</TH>
                  <TH>Quiz</TH>
                  <TH className="text-right">Usuários</TH>
                  <TH className="text-right">Agentes</TH>
                  <TH className="text-right">Créditos</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {items.map((org) => (
                  <TR key={org.id}>
                    <TD>
                      <Link href={`/admin/clientes/${org.id}`} className="font-medium text-ink hover:underline">
                        {org.tradeName ?? org.name}
                      </Link>
                      <p className="text-xs text-ink-3">
                        {org.document ? formatDocument(org.document) : "Sem documento"} · desde {formatDate(org.createdAt)}
                      </p>
                    </TD>
                    <TD>{org.onboardingCompletedAt ? <Badge tone="success">Concluído</Badge> : <Badge tone="warning">Pendente</Badge>}</TD>
                    <TD className="tabular text-right">{org._count.users}</TD>
                    <TD className="tabular text-right">{org._count.agents}</TD>
                    <TD className="tabular text-right">{org.creditBalance}</TD>
                    <TD>{org.status === "ACTIVE" ? <Badge tone="success">Ativa</Badge> : <Badge tone="danger">Suspensa</Badge>}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <Pagination path="/admin/clientes" params={params} page={page} pageSize={PAGE_SIZE} total={total} />
    </>
  );
}
