import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarClock, CalendarDays, ListChecks, Target, UserRoundPlus } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { OrganizationSummary } from "@/features/dashboard/organization-summary";
import { getDashboardData } from "@/features/dashboard/queries";
import { ACTIVITY_TYPE, LEAD_STATUS } from "@/features/crm/shared/labels";
import { formatCode, formatCurrency, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Visão geral" };

function StatTile({
  label,
  value,
  hint,
  href,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  tone?: "danger";
}) {
  const content = (
    <div className="flex h-full flex-col gap-1 rounded-surface border border-line bg-panel p-4 shadow-surface transition-colors">
      <p className="text-xs font-medium text-ink-2">{label}</p>
      <p className={cn("tabular text-2xl font-semibold tracking-tight text-ink", tone === "danger" && "text-danger")}>{value}</p>
      {hint ? <p className="text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-surface hover:[&>div]:border-ink-3/40">
      {content}
    </Link>
  ) : (
    content
  );
}

function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(now));
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export default async function DashboardPage() {
  const auth = await authorizePage("dashboard:read");
  if (!auth.allowed) return <AccessDenied permission="dashboard:read" />;
  const { user } = auth;
  const data = await getDashboardData(user);
  const now = new Date();
  const maxStage = Math.max(1, ...(data.deals?.stages.map((stage) => stage.count) ?? [0]));

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${user.name.split(" ")[0]}`}
        description={`${user.organization.tradeName ?? user.organization.name} · indicadores calculados a partir dos registros da empresa, de acordo com o seu nível de acesso.`}
        actions={
          can(user, "leads:create") ? (
            <Button asChild variant="primary">
              <Link href="/crm/leads/novo">
                <UserRoundPlus /> Novo lead
              </Link>
            </Button>
          ) : null
        }
      />

      <OrganizationSummary user={user} />

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {data.leads ? (
          <StatTile
            label="Leads em aberto"
            value={formatNumber(data.leads.open)}
            hint={`${formatNumber(data.leads.last30)} recebidos nos últimos 30 dias`}
            href="/crm/leads"
          />
        ) : null}
        {data.deals ? (
          <StatTile
            label="Pipeline em aberto"
            value={formatCurrency(data.deals.openValue)}
            hint={`${formatNumber(data.deals.openCount)} oportunidades em andamento`}
            href="/crm/pipeline"
          />
        ) : null}
        {data.deals ? (
          <StatTile
            label="Ganhos no mês"
            value={formatCurrency(data.deals.wonMonthValue)}
            hint={`${formatNumber(data.deals.wonMonthCount)} oportunidades ganhas`}
            href="/crm/oportunidades?status=WON"
          />
        ) : null}
        {data.clients ? (
          <StatTile label="Clientes ativos" value={formatNumber(data.clients.active)} href="/crm/clientes" />
        ) : null}
        {data.leads ? (
          <StatTile
            label="Taxa de conversão de leads"
            value={data.leads.conversionRate === null ? "—" : `${(data.leads.conversionRate * 100).toFixed(1).replace(".", ",")}%`}
            hint={
              data.leads.conversionRate === null
                ? "Sem leads registrados para calcular"
                : `${formatNumber(data.leads.converted)} de ${formatNumber(data.leads.total)} leads convertidos`
            }
          />
        ) : null}
        {data.activities ? (
          <StatTile
            label="Minhas atividades atrasadas"
            value={formatNumber(data.activities.overdue)}
            hint={`${formatNumber(data.activities.today)} vencem ainda hoje`}
            href="/crm/atividades?filtro=atrasadas"
            tone={data.activities.overdue > 0 ? "danger" : undefined}
          />
        ) : null}
      </section>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {data.deals ? (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Oportunidades por etapa</CardTitle>
                <CardDescription>Oportunidades em andamento no funil padrão.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/crm/pipeline">Abrir pipeline</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {data.deals.stages.length === 0 ? (
                <EmptyState compact icon={Target} title="Nenhum funil padrão configurado" description="Configure as etapas em Configurações › CRM." />
              ) : data.deals.openCount === 0 ? (
                <EmptyState
                  compact
                  icon={Target}
                  title="Nenhuma oportunidade em andamento"
                  description="As oportunidades criadas aparecerão distribuídas pelas etapas do funil."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {data.deals.stages.map((stage) => (
                    <li key={stage.id}>
                      <Tooltip content={`${stage.name}: ${formatNumber(stage.count)} · ${formatCurrency(stage.value)}`}>
                        <div className="group grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-md py-0.5">
                          <span className="truncate text-sm text-ink-2">{stage.name}</span>
                          <span className="relative h-2.5" aria-hidden>
                            {stage.count > 0 ? (
                              <span
                                className="absolute inset-y-0 left-0 rounded-r-[4px] bg-navy transition-opacity group-hover:opacity-80"
                                style={{ width: `${Math.max(2, (stage.count / maxStage) * 100)}%` }}
                              />
                            ) : (
                              <span className="absolute inset-y-0 left-0 w-px bg-line" />
                            )}
                          </span>
                          <span className="tabular text-right text-sm whitespace-nowrap text-ink">
                            {formatNumber(stage.count)}
                            <span className="ml-2 hidden text-xs text-ink-3 sm:inline">{formatCurrency(stage.value)}</span>
                          </span>
                        </div>
                      </Tooltip>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}

        {data.activities ? (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Minhas próximas atividades</CardTitle>
                <CardDescription>Pendências sob sua responsabilidade, por prazo.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/crm/atividades">Ver todas</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {data.activities.upcoming.length === 0 ? (
                <EmptyState compact icon={ListChecks} title="Nenhuma atividade pendente" description="Ligações, reuniões e follow-ups atribuídos a você aparecerão aqui." />
              ) : (
                <ul>
                  {data.activities.upcoming.map((activity) => {
                    const overdue = activity.dueAt !== null && activity.dueAt < now;
                    const related = activity.deal?.title ?? activity.client?.name ?? activity.lead?.name;
                    return (
                      <li key={activity.id} className="border-b border-line-soft last:border-b-0">
                        <Link href={`/crm/atividades?atividade=${activity.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-panel-2">
                          <span className={cn("mt-0.5", overdue ? "text-danger" : "text-ink-3")}>
                            {overdue ? <AlertTriangle className="size-4" aria-label="Atrasada" /> : <CalendarClock className="size-4" aria-hidden />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-ink">{activity.subject}</span>
                            <span className="block truncate text-xs text-ink-3">
                              {ACTIVITY_TYPE[activity.type].label}
                              {related ? ` · ${related}` : ""}
                            </span>
                          </span>
                          <span className={cn("shrink-0 text-xs", overdue ? "font-medium text-danger" : "text-ink-2")}>
                            {activity.dueAt ? formatDateTime(activity.dueAt) : "Sem prazo"}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}

        {data.leads ? (
          <Card className="xl:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Leads recentes em aberto</CardTitle>
                <CardDescription>Últimos leads recebidos que ainda aguardam tratamento.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/crm/leads">Ver leads</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {data.leads.recent.length === 0 ? (
                <EmptyState compact icon={CalendarDays} title="Nenhum lead em aberto" description="Cadastre um lead para iniciar o acompanhamento comercial." />
              ) : (
                <ul>
                  {data.leads.recent.map((lead) => (
                    <li key={lead.id} className="border-b border-line-soft last:border-b-0">
                      <Link href={`/crm/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-panel-2">
                        <span className="tabular w-20 shrink-0 font-mono text-xs text-ink-3">{formatCode("LD", lead.number)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-ink">{lead.name}</span>
                          <span className="block truncate text-xs text-ink-3">
                            {lead.companyName ?? "Sem empresa"} · {lead.owner?.name ?? "Sem responsável"}
                          </span>
                        </span>
                        <Badge tone={LEAD_STATUS[lead.status].tone}>{LEAD_STATUS[lead.status].label}</Badge>
                        <span className="hidden w-28 shrink-0 text-right text-xs text-ink-3 sm:block">{formatRelative(lead.receivedAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}
