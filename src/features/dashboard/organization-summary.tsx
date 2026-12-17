import "server-only";
import Link from "next/link";
import type { AuthUser } from "@/core/auth/types";
import { scopedDb } from "@/core/database/tenant";
import { can } from "@/core/permissions/access";
import { getCreditOverview } from "@/features/credits/queries";
import { countOpenTickets } from "@/features/support/queries";

const WHATSAPP_LABEL = {
  NOT_CONNECTED: "Não conectado",
  SETUP_REQUESTED: "Conexão solicitada",
  CONNECTED: "Conectado",
  DISCONNECTED: "Desconectado",
} as const;

/** Resumo da empresa cliente no Início: só números reais do banco, por permissão. */
export async function OrganizationSummary({ user }: { user: AuthUser }) {
  if (user.organization.kind !== "CUSTOMER") return null;
  const client = scopedDb(user);
  const [agents, activeAgents, credits, tickets, channel, knowledge] = await Promise.all([
    can(user, "org_agents:read") ? client.organizationAgent.count() : null,
    can(user, "org_agents:read") ? client.organizationAgent.count({ where: { status: "ACTIVE" } }) : null,
    can(user, "credits:read") ? getCreditOverview(user) : null,
    can(user, "support:read") ? countOpenTickets(user) : null,
    can(user, "whatsapp:read") ? client.whatsAppChannel.findFirst({ select: { status: true } }) : null,
    can(user, "knowledge:manage") ? client.knowledgeEntry.count({ where: { active: true } }) : null,
  ]);
  const tiles = [
    agents !== null && { label: "Agentes ativas", value: `${activeAgents} de ${agents}`, href: "/agentes" },
    credits && { label: "Créditos", value: String(credits.balance), hint: `${credits.freeRemaining} edições grátis no mês`, href: "/ia/creditos" },
    tickets !== null && { label: "Chamados em aberto", value: String(tickets), href: "/suporte" },
    can(user, "whatsapp:read") && { label: "WhatsApp", value: WHATSAPP_LABEL[channel?.status ?? "NOT_CONNECTED"], href: "/whatsapp" },
    knowledge !== null && { label: "Base de conhecimento", value: `${knowledge} informações`, href: "/ia/conhecimento" },
  ].filter(Boolean) as { label: string; value: string; hint?: string; href: string }[];
  if (tiles.length === 0) return null;

  return (
    <section aria-label="Sua empresa" className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
      {tiles.map((tile) => (
        <Link key={tile.label} href={tile.href} className="block rounded-surface hover:[&>div]:border-ink-3/40">
          <div className="flex h-full flex-col gap-1 rounded-surface border border-line bg-panel p-4 shadow-surface transition-colors">
            <p className="text-xs font-medium text-ink-2">{tile.label}</p>
            <p className="tabular text-lg font-semibold tracking-tight text-ink">{tile.value}</p>
            {tile.hint ? <p className="text-xs text-ink-3">{tile.hint}</p> : null}
          </div>
        </Link>
      ))}
    </section>
  );
}
