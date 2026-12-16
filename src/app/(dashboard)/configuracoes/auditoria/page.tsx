import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { ListToolbar, SearchFilter, SelectFilter } from "@/components/data/list-toolbar";
import { Pagination } from "@/components/data/pagination";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { listAuditActors, listAuditEntityTypes, listAuditLogs } from "@/features/settings/queries";
import { formatDateTime } from "@/lib/format";
import { PAGE_SIZE, enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Auditoria" };

const ENTITY_LABELS: Record<string, string> = {
  user: "Usuário",
  role: "Função",
  setting: "Configuração",
  lead_source: "Origem de lead",
  segment: "Segmento",
  pipeline_stage: "Etapa do pipeline",
  lead: "Lead",
  client: "Cliente",
  client_contact: "Contato de cliente",
  client_address: "Endereço de cliente",
  deal: "Oportunidade",
  activity: "Atividade",
  note: "Nota",
};

const PERIODS = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 } as const;
const PERIOD_OPTIONS = [
  { value: "24h", label: "Últimas 24 horas" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "90d", label: "Últimos 90 dias" },
];

function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "sim" : "não";
  if (typeof value === "string" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}

function ChangesList({ changes }: { changes: unknown }) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return null;
  const entries = Object.entries(changes as Record<string, { from?: unknown; to?: unknown }>);
  if (entries.length === 0) return null;
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-xs text-info">{entries.length} campo(s) alterado(s)</summary>
      <dl className="mt-1 grid gap-0.5 text-xs">
        {entries.map(([field, change]) => (
          <div key={field} className="flex flex-wrap gap-1">
            <dt className="font-mono text-ink-3">{field}:</dt>
            <dd className="text-ink-2">
              <span className="line-through decoration-ink-3/60">{formatChangeValue(change?.from)}</span> →{" "}
              <span className="text-ink">{formatChangeValue(change?.to)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default async function AuditPage({ searchParams }: PageProps<"/configuracoes/auditoria">) {
  const auth = await authorizePage("audit:read");
  if (!auth.allowed) return <AccessDenied permission="audit:read" />;
  const params = await searchParams;
  const period = enumParam(params, "periodo", Object.keys(PERIODS) as (keyof typeof PERIODS)[]);
  const filters = {
    entityType: stringParam(params, "entidade"),
    actorId: uuidParam(params, "usuario"),
    action: stringParam(params, "q"),
    sinceDays: period ? PERIODS[period] : undefined,
    page: pageParam(params),
  };
  const [{ items, total }, entityTypes, actors] = await Promise.all([listAuditLogs(filters), listAuditEntityTypes(), listAuditActors()]);
  const filtered = Boolean(filters.entityType || filters.actorId || filters.action || period);

  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Trilha imutável das operações realizadas na plataforma. Senhas, tokens e segredos nunca são registrados."
        breadcrumbs={[{ label: "Configurações" }, { label: "Auditoria" }]}
      />
      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar por ação (ex.: login, lead.created)…" />
          <SelectFilter
            param="entidade"
            label="Entidade"
            allLabel="Todas"
            options={entityTypes.map((type) => ({ value: type, label: ENTITY_LABELS[type] ?? type }))}
          />
          <SelectFilter param="usuario" label="Usuário" options={actors.map((actor) => ({ value: actor.id, label: actor.name }))} />
          <SelectFilter param="periodo" label="Período" allLabel="Todo o histórico" options={PERIOD_OPTIONS} />
        </ListToolbar>
        {items.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title={filtered ? "Nenhum evento encontrado" : "Nenhum evento registrado"}
            description={filtered ? "Ajuste os filtros." : undefined}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH className="w-40">Data e hora</TH>
                <TH>Evento</TH>
                <TH className="hidden md:table-cell">Entidade</TH>
                <TH className="hidden lg:table-cell">Usuário</TH>
                <TH className="hidden xl:table-cell">IP</TH>
              </tr>
            </THead>
            <TBody>
              {items.map((item) => (
                <TR key={item.id}>
                  <TD className="tabular align-top text-xs text-ink-2">{formatDateTime(item.createdAt)}</TD>
                  <TD className="align-top">
                    <p className="text-sm text-ink">{item.summary ?? item.action}</p>
                    <p className="font-mono text-[11px] text-ink-3">{item.action}</p>
                    <ChangesList changes={item.changes} />
                  </TD>
                  <TD className="hidden align-top text-sm text-ink-2 md:table-cell">{ENTITY_LABELS[item.entityType] ?? item.entityType}</TD>
                  <TD className="hidden align-top text-sm text-ink-2 lg:table-cell">{item.actor?.name ?? "Sistema"}</TD>
                  <TD className="hidden align-top font-mono text-xs text-ink-3 xl:table-cell">{item.ipAddress ?? "—"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination path="/configuracoes/auditoria" params={params} page={filters.page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
