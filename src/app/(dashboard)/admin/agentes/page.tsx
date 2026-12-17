import type { Metadata } from "next";
import Link from "next/link";
import { Bot } from "lucide-react";
import { ListToolbar, SearchFilter, SelectFilter } from "@/components/data/list-toolbar";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { getEnv } from "@/config/env";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { SyncAgentsButton } from "@/features/agents/components/sync-agents-button";
import { AGENT_COMPANY, AGENT_COMPANY_VALUES, AGENT_STATUS, AGENT_STATUS_VALUES, AGENT_SYNC_STATUS } from "@/features/agents/labels";
import { listAgents, listRecentSyncs } from "@/features/agents/queries";
import { formatDateTime, formatNumber } from "@/lib/format";
import { enumParam, stringParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Catálogo de agentes" };

export default async function AgentsPage({ searchParams }: PageProps<"/admin/agentes">) {
  const auth = await authorizePage("agents:read");
  if (!auth.allowed) return <AccessDenied permission="agents:read" />;
  const params = await searchParams;
  const filters = {
    q: stringParam(params, "q"),
    status: enumParam(params, "status", AGENT_STATUS_VALUES),
    company: enumParam(params, "empresa", AGENT_COMPANY_VALUES),
    showRemoved: stringParam(params, "fora") === "1",
  };
  const [agents, syncs] = await Promise.all([listAgents(filters), listRecentSyncs(1)]);
  const lastSync = syncs[0];
  const vaultConfigured = Boolean(getEnv().AGENTS_VAULT_PATH);
  const filtered = Boolean(filters.q || filters.status || filters.company);

  return (
    <>
      <PageHeader
        title="Catálogo de agentes"
        description="As agentes de IA do Grupo Azul, espelhadas do cofre de conhecimento (cerebro-obsidian). A LuzIA só registra e organiza: não executa agentes nem altera regras."
        breadcrumbs={[{ label: "Administração" }, { label: "Catálogo de agentes" }]}
        meta={
          lastSync ? (
            <Badge tone={AGENT_SYNC_STATUS[lastSync.status].tone} dot>
              Última sincronização: {AGENT_SYNC_STATUS[lastSync.status].label.toLowerCase()} em{" "}
              {formatDateTime(lastSync.finishedAt ?? lastSync.startedAt)}
              {lastSync.sourceCommit ? ` · commit ${lastSync.sourceCommit.slice(0, 7)}` : ""}
            </Badge>
          ) : (
            <Badge tone="neutral">Nunca sincronizado</Badge>
          )
        }
        actions={can(auth.user, "agents:sync") ? <SyncAgentsButton disabled={!vaultConfigured} /> : null}
      />
      {lastSync?.status === "FAILED" && lastSync.error ? (
        <p role="alert" className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
          A última sincronização falhou: {lastSync.error}
        </p>
      ) : null}
      <Card>
        <ListToolbar>
          <SearchFilter placeholder="Buscar por nome, setor, função ou dono" />
          <SelectFilter
            param="status"
            label="Status"
            options={AGENT_STATUS_VALUES.map((value) => ({ value, label: AGENT_STATUS[value].label }))}
          />
          <SelectFilter
            param="empresa"
            label="Empresa"
            allLabel="Todas"
            options={AGENT_COMPANY_VALUES.map((value) => ({ value, label: AGENT_COMPANY[value] }))}
          />
        </ListToolbar>
        {agents.length === 0 ? (
          <EmptyState
            icon={Bot}
            title={filtered ? "Nenhuma agente encontrada" : "Nenhuma agente importada"}
            description={
              filtered
                ? "Ajuste a busca ou os filtros."
                : vaultConfigured
                  ? "Clique em \"Sincronizar com o cofre\" ou rode npm run agents:import no terminal."
                  : "Defina AGENTS_VAULT_PATH no arquivo .env com a pasta do cerebro-obsidian e sincronize."
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Agente</TH>
                <TH className="hidden lg:table-cell">Empresa</TH>
                <TH className="hidden md:table-cell">Dono humano</TH>
                <TH>Status</TH>
                <TH className="hidden sm:table-cell text-right">Regras ativas</TH>
                <TH className="hidden sm:table-cell text-right">Versão</TH>
              </tr>
            </THead>
            <TBody>
              {agents.map((agent) => (
                <TR key={agent.id}>
                  <TD>
                    <Link href={`/admin/agentes/${agent.slug}`} className="block hover:underline">
                      <span className="block font-medium">{agent.name}</span>
                      <span className="block text-xs text-ink-3">{agent.area}</span>
                    </Link>
                  </TD>
                  <TD className="hidden text-ink-2 lg:table-cell">{agent.company ? AGENT_COMPANY[agent.company] : "—"}</TD>
                  <TD className="hidden text-ink-2 md:table-cell">{agent.humanOwner ?? "—"}</TD>
                  <TD>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={AGENT_STATUS[agent.status].tone} dot>
                        {AGENT_STATUS[agent.status].label}
                      </Badge>
                      {agent.removedFromSourceAt ? <Badge tone="warning">Fora do cofre</Badge> : null}
                    </div>
                    {agent.statusNote && agent.statusNote !== AGENT_STATUS[agent.status].label ? (
                      <span className="mt-1 block text-xs text-ink-3">{agent.statusNote}</span>
                    ) : null}
                  </TD>
                  <TD className="tabular hidden text-right text-ink-2 sm:table-cell">
                    {agent.activeRules === null ? "—" : formatNumber(agent.activeRules)}
                  </TD>
                  <TD className="tabular hidden text-right text-ink-2 sm:table-cell">v{agent.version}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
      <p className="mt-3 text-xs text-ink-3">
        Fonte: mapa oficial e README da pasta agentes/ do cofre. O número de regras é o registrado no cofre; a fonte da
        verdade das regras continua sendo o Métricas, que ainda não está conectado à LuzIA.
      </p>
    </>
  );
}
