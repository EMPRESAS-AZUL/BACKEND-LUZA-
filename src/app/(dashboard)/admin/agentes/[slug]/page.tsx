import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { History } from "lucide-react";
import { DetailList } from "@/components/data/detail-list";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { AGENT_COMPANY, AGENT_FIELD_LABEL, AGENT_STATUS } from "@/features/agents/labels";
import { getAgentBySlug } from "@/features/agents/queries";
import { formatDateOnly, formatDateTime, formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Agente" };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function describeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "vazio";
  if (Array.isArray(value)) return value.length === 0 ? "nenhum" : value.join("; ");
  return String(value);
}

function changeLines(changes: unknown): { field: string; from: string; to: string }[] {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [];
  return Object.entries(changes as Record<string, { from?: unknown; to?: unknown }>).map(([field, change]) => ({
    field: AGENT_FIELD_LABEL[field] ?? field,
    from: describeValue(change?.from),
    to: describeValue(change?.to),
  }));
}

export default async function AgentDetailPage({ params }: PageProps<"/admin/agentes/[slug]">) {
  const auth = await authorizePage("agents:read");
  if (!auth.allowed) return <AccessDenied permission="agents:read" />;
  const { slug } = await params;
  if (!SLUG_PATTERN.test(slug)) notFound();
  const agent = await getAgentBySlug(slug);
  if (!agent) notFound();

  return (
    <>
      <PageHeader
        title={agent.name}
        description={agent.summary ?? agent.area}
        breadcrumbs={[{ label: "Administração" }, { label: "Catálogo de agentes", href: "/admin/agentes" }, { label: agent.name }]}
        meta={
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={AGENT_STATUS[agent.status].tone} dot>
              {AGENT_STATUS[agent.status].label}
            </Badge>
            <Badge tone="neutral">v{agent.version}</Badge>
            {agent.removedFromSourceAt ? (
              <Badge tone="warning">Fora do cofre desde {formatDateTime(agent.removedFromSourceAt)}</Badge>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Ficha</CardTitle>
                <CardDescription>Dados do mapa oficial e do README do cofre. Somente leitura.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <DetailList
                columns={2}
                items={[
                  { label: "Setor", value: agent.area },
                  { label: "Empresa", value: agent.company ? AGENT_COMPANY[agent.company] : null },
                  { label: "Dono humano", value: agent.humanOwner },
                  { label: "Regras ativas (no cofre)", value: agent.activeRules === null ? null : formatNumber(agent.activeRules) },
                  { label: "Cabeçalho da mensagem", value: agent.headerLine, wide: true },
                  { label: "Onde atua", value: agent.whereActs, wide: true },
                  { label: "O que faz", value: agent.summary, wide: true },
                  { label: "Situação no cofre", value: agent.statusNote, wide: true },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Assuntos que chegam a esta agente</CardTitle>
                <CardDescription>Seção &ldquo;Quem passa para quem&rdquo; do mapa oficial.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {agent.handoffs.length === 0 ? (
                <p className="text-sm text-ink-3">O mapa oficial não encaminha assuntos para esta agente.</p>
              ) : (
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-ink-2">
                  {agent.handoffs.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Origem</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                items={[
                  {
                    label: "Ficha no cofre",
                    value: agent.sourcePath ? <code className="font-mono text-xs">{agent.sourcePath}</code> : "Sem ficha própria no cofre",
                  },
                  { label: "Ficha atualizada em", value: agent.sourceUpdatedAt ? formatDateOnly(agent.sourceUpdatedAt) : null },
                  {
                    label: "Última sincronização",
                    value: agent.lastSync?.finishedAt ? formatDateTime(agent.lastSync.finishedAt) : null,
                  },
                  {
                    label: "Commit do cofre",
                    value: agent.lastSync?.sourceCommit ? (
                      <code className="font-mono text-xs">{agent.lastSync.sourceCommit.slice(0, 12)}</code>
                    ) : null,
                  },
                  { label: "Execução", value: "Fora da LuzIA (WhatsApp/UAZAPI, Claude e Métricas). Não conectado." },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Versões</CardTitle>
                <CardDescription>Uma versão nova a cada mudança encontrada no cofre.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {agent.revisions.length === 0 ? (
                <EmptyState compact icon={History} title="Sem histórico" />
              ) : (
                <ol className="flex flex-col gap-3 text-sm">
                  {agent.revisions.map((revision) => {
                    const lines = changeLines(revision.changes);
                    return (
                      <li key={revision.id} className="border-l-2 border-line pl-3">
                        <p className="font-medium text-ink">
                          v{revision.version}{" "}
                          <span className="font-normal text-ink-3">
                            · {formatDateTime(revision.createdAt)}
                            {revision.sync?.sourceCommit ? ` · ${revision.sync.sourceCommit.slice(0, 7)}` : ""}
                          </span>
                        </p>
                        {revision.version === 1 ? (
                          <p className="text-ink-2">Primeira importação do cofre.</p>
                        ) : lines.length === 0 ? (
                          <p className="text-ink-2">Voltou a constar no cofre.</p>
                        ) : (
                          <ul className="mt-1 space-y-1 text-ink-2">
                            {lines.map((line) => (
                              <li key={line.field}>
                                <span className="text-ink">{line.field}:</span> {line.from} → {line.to}
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
