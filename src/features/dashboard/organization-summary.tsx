import "server-only";
import Link from "next/link";
import type { AuthUser } from "@/core/auth/types";
import { getOrganizationSummary } from "./queries";

const WHATSAPP_LABEL = {
  NOT_CONNECTED: "Não conectado",
  SETUP_REQUESTED: "Conexão solicitada",
  CONNECTED: "Conectado",
  DISCONNECTED: "Desconectado",
} as const;

/** Resumo da empresa cliente no Início: só números reais do banco, por permissão. */
export async function OrganizationSummary({ user }: { user: AuthUser }) {
  const summary = await getOrganizationSummary(user);
  if (!summary) return null;
  const { agents, credits, openTickets, whatsappStatus, knowledgeEntries } = summary;
  const tiles = [
    agents && { label: "Agentes ativas", value: `${agents.active} de ${agents.total}`, href: "/agentes" },
    credits && { label: "Créditos", value: String(credits.balance), hint: `${credits.freeRemaining} edições grátis no mês`, href: "/ia/creditos" },
    openTickets !== null && { label: "Chamados em aberto", value: String(openTickets), href: "/suporte" },
    whatsappStatus && { label: "WhatsApp", value: WHATSAPP_LABEL[whatsappStatus], href: "/whatsapp" },
    knowledgeEntries !== null && { label: "Base de conhecimento", value: `${knowledgeEntries} informações`, href: "/ia/conhecimento" },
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
