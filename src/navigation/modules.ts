import {
  BarChart3,
  Bot,
  FileSignature,
  FolderKanban,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AccessSubject } from "@/core/permissions/access";
import { can } from "@/core/permissions/access";
import type { PermissionKey } from "@/core/permissions/catalog";

/**
 * Registro único de navegação. Usado pelo rail, painel, navegação móvel,
 * paleta de comandos e pelas páginas de módulos planejados.
 *
 * `status: "planned"` indica um módulo ainda não implementado: ele aparece na
 * navegação com o selo da fase prevista e sua página explica o escopo, sem
 * exibir dados ou comportamentos simulados.
 *
 * As permissões aqui servem apenas para ocultar itens na interface — a
 * autorização efetiva ocorre sempre no servidor.
 */

export type NavStatus = "available" | "planned";

export type NavItem = {
  href: string;
  label: string;
  permission?: PermissionKey;
  status: NavStatus;
  /** Fase do roadmap em que o item será entregue (apenas para itens planejados). */
  phase?: number;
  keywords?: string[];
  /** Escopo previsto (exibido na página de módulo planejado). */
  scope?: string[];
};

export type NavGroup = { label?: string; items: NavItem[] };

export type NavModule = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Prefixos de URL que ativam o módulo. */
  match: string[];
  groups: NavGroup[];
};

export const NAV_MODULES: NavModule[] = [
  {
    id: "inicio",
    label: "Início",
    icon: LayoutDashboard,
    match: ["/"],
    groups: [
      {
        items: [
          { href: "/", label: "Visão geral", permission: "dashboard:read", status: "available", keywords: ["dashboard", "painel", "indicadores"] },
        ],
      },
    ],
  },
  {
    id: "crm",
    label: "CRM",
    icon: Handshake,
    match: ["/crm"],
    groups: [
      {
        label: "Relacionamento",
        items: [
          { href: "/crm/leads", label: "Leads", permission: "leads:read", status: "available", keywords: ["prospects", "contatos"] },
          { href: "/crm/clientes", label: "Clientes", permission: "clients:read", status: "available", keywords: ["empresas", "pf", "pj", "contas"] },
        ],
      },
      {
        label: "Vendas",
        items: [
          { href: "/crm/pipeline", label: "Pipeline", permission: "deals:read", status: "available", keywords: ["kanban", "funil", "etapas"] },
          { href: "/crm/oportunidades", label: "Oportunidades", permission: "deals:read", status: "available", keywords: ["negócios", "deals"] },
          { href: "/crm/atividades", label: "Atividades", permission: "activities:read", status: "available", keywords: ["tarefas", "ligações", "reuniões", "follow-up"] },
        ],
      },
    ],
  },
  {
    id: "agentes",
    label: "Agentes IA",
    icon: Bot,
    match: ["/agentes"],
    groups: [
      {
        items: [
          {
            href: "/agentes",
            label: "Catálogo de agentes",
            status: "planned",
            phase: 4,
            keywords: ["ia", "agentes", "versões"],
            scope: [
              "Catálogo dos agentes de IA existentes da LuzIA, com versões e status.",
              "Vinculação de agentes a clientes e acompanhamento por contrato.",
              "Nenhum mecanismo de IA novo será criado: o módulo apenas registra e organiza os agentes já existentes.",
            ],
          },
          {
            href: "/agentes/integracoes",
            label: "Integrações",
            status: "planned",
            phase: 4,
            keywords: ["api", "webhook", "conexões"],
            scope: [
              "Contratos e pontos de integração para conectar os agentes existentes ao CRM.",
              "Cada integração exibirá status real (pendente, não conectada ou conectada) — sem conexões simuladas.",
              "Credenciais armazenadas com criptografia e sem exposição ao navegador.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "projetos",
    label: "Projetos",
    icon: FolderKanban,
    match: ["/projetos"],
    groups: [
      {
        items: [
          {
            href: "/projetos",
            label: "Implantações",
            status: "planned",
            phase: 4,
            keywords: ["projetos", "implantação", "onboarding"],
            scope: [
              "Projetos de implantação por cliente, em Kanban e em lista.",
              "Etapas, responsáveis, prazos e histórico de cada implantação.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "suporte",
    label: "Suporte",
    icon: LifeBuoy,
    match: ["/suporte"],
    groups: [
      {
        items: [
          {
            href: "/suporte",
            label: "Chamados",
            status: "planned",
            phase: 4,
            keywords: ["tickets", "sla", "atendimento"],
            scope: ["Chamados de suporte por cliente com prioridade, responsável e controle de SLA."],
          },
        ],
      },
    ],
  },
  {
    id: "comercial",
    label: "Comercial",
    icon: FileSignature,
    match: ["/comercial"],
    groups: [
      {
        items: [
          {
            href: "/comercial/propostas",
            label: "Propostas",
            status: "planned",
            phase: 5,
            keywords: ["orçamento", "pdf"],
            scope: ["Propostas comerciais vinculadas a oportunidades, com versões e geração de PDF."],
          },
          {
            href: "/comercial/contratos",
            label: "Contratos",
            status: "planned",
            phase: 5,
            keywords: ["contrato", "vigência", "renovação"],
            scope: ["Contratos por cliente com vigência, valores, anexos e renovação."],
          },
        ],
      },
    ],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    icon: Wallet,
    match: ["/financeiro"],
    groups: [
      {
        items: [
          {
            href: "/financeiro",
            label: "Receitas e cobranças",
            status: "planned",
            phase: 5,
            keywords: ["receita", "faturamento", "cobrança", "mrr"],
            scope: [
              "Receitas recorrentes e avulsas originadas de contratos.",
              "Nenhum gateway de pagamento será conectado sem credenciais e autorização.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "relatorios",
    label: "Relatórios",
    icon: BarChart3,
    match: ["/relatorios"],
    groups: [
      {
        items: [
          {
            href: "/relatorios",
            label: "Relatórios",
            status: "planned",
            phase: 6,
            keywords: ["métricas", "conversão", "exportar"],
            scope: ["Relatórios comerciais, operacionais e financeiros derivados dos dados registrados, com exportação."],
          },
        ],
      },
    ],
  },
  {
    id: "equipe",
    label: "Equipe",
    icon: UsersRound,
    match: ["/equipe"],
    groups: [
      {
        items: [
          { href: "/equipe/usuarios", label: "Usuários", permission: "users:read", status: "available", keywords: ["pessoas", "acessos", "colaboradores"] },
          { href: "/equipe/funcoes", label: "Funções e permissões", permission: "roles:read", status: "available", keywords: ["rbac", "perfis", "papéis"] },
        ],
      },
    ],
  },
  {
    id: "configuracoes",
    label: "Configurações",
    icon: Settings,
    match: ["/configuracoes"],
    groups: [
      {
        label: "Pessoal",
        items: [{ href: "/configuracoes/preferencias", label: "Preferências", status: "available", keywords: ["tema", "densidade", "senha", "sessões"] }],
      },
      {
        label: "Organização",
        items: [
          { href: "/configuracoes/empresa", label: "Empresa", permission: "settings:read", status: "available", keywords: ["dados", "cnpj"] },
          { href: "/configuracoes/crm", label: "CRM", permission: "crm_settings:manage", status: "available", keywords: ["origens", "segmentos", "etapas", "funil"] },
          { href: "/configuracoes/auditoria", label: "Auditoria", permission: "audit:read", status: "available", keywords: ["logs", "histórico", "lgpd"] },
        ],
      },
    ],
  },
];

export function isNavItemVisible(item: NavItem, subject: AccessSubject): boolean {
  return item.permission ? can(subject, item.permission) : true;
}

/** Módulos e itens visíveis para o usuário (somente para exibição). */
export function visibleModules(subject: AccessSubject): NavModule[] {
  return NAV_MODULES.map((navModule) => ({
    ...navModule,
    groups: navModule.groups
      .map((group) => ({ ...group, items: group.items.filter((item) => isNavItemVisible(item, subject)) }))
      .filter((group) => group.items.length > 0),
  })).filter((navModule) => navModule.groups.length > 0);
}

export function moduleHref(navModule: NavModule): string {
  return navModule.groups[0]?.items[0]?.href ?? "/";
}

function matchLength(navModule: NavModule, pathname: string): number {
  let best = -1;
  for (const prefix of navModule.match) {
    const matches = prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(`${prefix}/`);
    if (matches) best = Math.max(best, prefix.length);
  }
  return best;
}

export function findActiveModule(modules: NavModule[], pathname: string): NavModule | undefined {
  let active: NavModule | undefined;
  let bestLength = -1;
  for (const navModule of modules) {
    const length = matchLength(navModule, pathname);
    if (length > bestLength) {
      active = navModule;
      bestLength = length;
    }
  }
  return active;
}

export function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function findPlannedItem(pathname: string): { navModule: NavModule; item: NavItem } | undefined {
  for (const navModule of NAV_MODULES) {
    for (const group of navModule.groups) {
      const item = group.items.find((candidate) => candidate.status === "planned" && candidate.href === pathname);
      if (item) return { navModule, item };
    }
  }
  return undefined;
}
