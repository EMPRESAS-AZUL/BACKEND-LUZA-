import "server-only";
import { scopedDb } from "@/core/database/tenant";
import { can, ownershipScope } from "@/core/permissions/access";
import type { AuthUser } from "@/core/auth/types";
import { ownedWhere } from "@/features/crm/shared/scope";
import { getCreditOverview } from "@/features/credits/queries";
import { countOpenTickets } from "@/features/support/queries";

/**
 * Indicadores do painel inicial. Todos os números são calculados a partir dos
 * registros do banco, respeitando permissões e escopo de propriedade.
 * Seções sem permissão retornam `null` (a interface as omite).
 */
export async function getDashboardData(user: AuthUser, now = new Date()) {
  const db = scopedDb(user);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const leads = can(user, "leads:read")
    ? await (async () => {
        const where = { deletedAt: null, ...ownedWhere(ownershipScope(user, "leads")) };
        const [byStatus, last30, recent] = await Promise.all([
          db.lead.groupBy({ by: ["status"], where, _count: { _all: true } }),
          db.lead.count({ where: { ...where, receivedAt: { gte: thirtyDaysAgo } } }),
          db.lead.findMany({
            where: { ...where, status: { in: ["NEW", "IN_CONTACT", "QUALIFIED"] } },
            orderBy: { receivedAt: "desc" },
            take: 5,
            select: {
              id: true,
              number: true,
              name: true,
              companyName: true,
              status: true,
              receivedAt: true,
              owner: { select: { name: true } },
            },
          }),
        ]);
        const count = (status: string) => byStatus.find((row) => row.status === status)?._count._all ?? 0;
        const total = byStatus.reduce((sum, row) => sum + row._count._all, 0);
        const converted = count("CONVERTED");
        return {
          open: count("NEW") + count("IN_CONTACT") + count("QUALIFIED"),
          new: count("NEW"),
          last30,
          total,
          converted,
          conversionRate: total > 0 ? converted / total : null,
          recent,
        };
      })()
    : null;

  const clients = can(user, "clients:read")
    ? { active: await db.client.count({ where: { deletedAt: null, status: "ACTIVE" } }) }
    : null;

  const deals = can(user, "deals:read")
    ? await (async () => {
        const where = { deletedAt: null, ...ownedWhere(ownershipScope(user, "deals")) };
        const [open, wonMonth, pipeline] = await Promise.all([
          db.deal.aggregate({ where: { ...where, status: "OPEN" }, _count: { _all: true }, _sum: { value: true } }),
          db.deal.aggregate({
            where: { ...where, status: "WON", closedAt: { gte: monthStart } },
            _count: { _all: true },
            _sum: { value: true },
          }),
          db.pipeline.findFirst({
            where: { isDefault: true, active: true },
            select: {
              id: true,
              name: true,
              stages: {
                where: { active: true, kind: "OPEN" },
                orderBy: { position: "asc" },
                select: { id: true, name: true, color: true },
              },
            },
          }),
        ]);
        const byStage = pipeline
          ? await db.deal.groupBy({
              by: ["stageId"],
              where: { ...where, pipelineId: pipeline.id, status: "OPEN" },
              _count: { _all: true },
              _sum: { value: true },
            })
          : [];
        return {
          openCount: open._count._all,
          openValue: Number(open._sum.value ?? 0),
          wonMonthCount: wonMonth._count._all,
          wonMonthValue: Number(wonMonth._sum.value ?? 0),
          stages:
            pipeline?.stages.map((stage) => {
              const row = byStage.find((item) => item.stageId === stage.id);
              return { ...stage, count: row?._count._all ?? 0, value: Number(row?._sum.value ?? 0) };
            }) ?? [],
        };
      })()
    : null;

  const activities = can(user, "activities:read")
    ? await (async () => {
        const mine = { ownerId: user.id, status: "PENDING" as const };
        const [overdue, today, upcoming] = await Promise.all([
          db.activity.count({ where: { ...mine, dueAt: { lt: now } } }),
          db.activity.count({ where: { ...mine, dueAt: { gte: now, lte: endOfToday } } }),
          db.activity.findMany({
            where: mine,
            orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
            take: 6,
            select: {
              id: true,
              type: true,
              subject: true,
              dueAt: true,
              lead: { select: { id: true, name: true } },
              client: { select: { id: true, name: true } },
              deal: { select: { id: true, title: true } },
            },
          }),
        ]);
        return { overdue, today, upcoming };
      })()
    : null;

  return { leads, clients, deals, activities };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

/**
 * Resumo da empresa cliente no Início: só números reais do banco, por permissão.
 * Cada campo é `null` quando o usuário não pode vê-lo; equipe interna recebe `null`.
 */
export async function getOrganizationSummary(user: AuthUser) {
  if (user.organization.kind !== "CUSTOMER") return null;
  const client = scopedDb(user);
  const [agents, activeAgents, credits, openTickets, channel, knowledgeEntries] = await Promise.all([
    can(user, "org_agents:read") ? client.organizationAgent.count() : null,
    can(user, "org_agents:read") ? client.organizationAgent.count({ where: { status: "ACTIVE" } }) : null,
    can(user, "credits:read") ? getCreditOverview(user) : null,
    can(user, "support:read") ? countOpenTickets(user) : null,
    can(user, "whatsapp:read") ? client.whatsAppChannel.findFirst({ select: { status: true } }) : null,
    can(user, "knowledge:manage") ? client.knowledgeEntry.count({ where: { active: true } }) : null,
  ]);
  return {
    agents: agents === null ? null : { total: agents, active: activeAgents ?? 0 },
    credits: credits ? { balance: credits.balance, freeRemaining: credits.freeRemaining } : null,
    openTickets,
    whatsappStatus: can(user, "whatsapp:read") ? (channel?.status ?? "NOT_CONNECTED") : null,
    knowledgeEntries,
  };
}

export type OrganizationSummaryData = Awaited<ReturnType<typeof getOrganizationSummary>>;
