/**
 * Catálogo de permissões da plataforma (fonte única da verdade).
 *
 * - Formato da chave: "<recurso>:<ação>".
 * - O seed sincroniza este catálogo com a tabela `permissions`.
 * - Novos módulos adicionam suas permissões aqui ao serem implementados.
 * - Este arquivo é isomórfico: pode ser usado no servidor e na interface
 *   (a interface apenas oculta ações; a verificação real ocorre sempre no servidor).
 */

export const MODULES = {
  dashboard: "Início",
  crm: "CRM / Comercial",
  team: "Equipe e usuários",
  agents: "Agentes IA",
  ai: "IA, base de conhecimento e créditos",
  support: "Suporte",
  whatsapp: "WhatsApp",
  platform: "Administração da plataforma",
  settings: "Configurações",
  audit: "Auditoria",
} as const;

export type ModuleKey = keyof typeof MODULES;

type PermissionDefinition = {
  module: ModuleKey;
  description: string;
};

export const PERMISSIONS = {
  // Início
  "dashboard:read": { module: "dashboard", description: "Visualizar o painel inicial e seus indicadores" },

  // CRM — leads
  "leads:read": { module: "crm", description: "Visualizar leads" },
  "leads:create": { module: "crm", description: "Cadastrar leads" },
  "leads:update": { module: "crm", description: "Editar leads" },
  "leads:delete": { module: "crm", description: "Excluir leads" },
  "leads:convert": { module: "crm", description: "Converter leads em clientes" },
  "leads:assign": { module: "crm", description: "Distribuir leads entre responsáveis" },
  "leads:view_all": {
    module: "crm",
    description: "Acessar leads de todos os responsáveis (sem essa permissão, apenas os próprios)",
  },

  // CRM — clientes
  "clients:read": { module: "crm", description: "Visualizar clientes, contatos e endereços" },
  "clients:create": { module: "crm", description: "Cadastrar clientes" },
  "clients:update": { module: "crm", description: "Editar clientes, contatos e endereços" },
  "clients:delete": { module: "crm", description: "Excluir clientes" },

  // CRM — oportunidades
  "deals:read": { module: "crm", description: "Visualizar oportunidades e o pipeline" },
  "deals:create": { module: "crm", description: "Cadastrar oportunidades" },
  "deals:update": { module: "crm", description: "Editar oportunidades e movimentá-las no pipeline" },
  "deals:delete": { module: "crm", description: "Excluir oportunidades" },
  "deals:view_all": {
    module: "crm",
    description: "Acessar oportunidades de todos os responsáveis (sem essa permissão, apenas as próprias)",
  },

  // CRM — atividades, tarefas e anotações
  "activities:read": { module: "crm", description: "Visualizar atividades, tarefas e anotações" },
  "activities:create": { module: "crm", description: "Registrar atividades, tarefas e anotações" },
  "activities:update": { module: "crm", description: "Editar e concluir atividades" },
  "activities:delete": { module: "crm", description: "Excluir atividades e anotações" },
  "activities:view_all": {
    module: "crm",
    description: "Acessar atividades de todos os colaboradores (sem essa permissão, apenas as próprias)",
  },

  // CRM — configurações comerciais
  "crm_settings:manage": {
    module: "crm",
    description: "Configurar origens, segmentos e etapas do pipeline",
  },

  // Equipe e acesso
  "users:read": { module: "team", description: "Visualizar colaboradores" },
  "users:manage": { module: "team", description: "Cadastrar, editar e desativar colaboradores" },
  "roles:read": { module: "team", description: "Visualizar funções e permissões" },
  "roles:manage": { module: "team", description: "Criar funções e alterar permissões" },

  // Agentes IA — catálogo interno (espelho do cofre; a LuzIA não executa agentes)
  "agents:read": { module: "agents", description: "Visualizar o catálogo interno de agentes (cofre), versões e integrações" },
  "agents:sync": {
    module: "agents",
    description: "Sincronizar o catálogo de agentes com o cofre de conhecimento (somente leitura do cofre)",
  },

  // Agentes contratadas pela empresa
  "org_agents:read": { module: "agents", description: "Visualizar as agentes contratadas pela empresa" },
  "org_agents:configure": {
    module: "agents",
    description: "Configurar as agentes contratadas (edições pelo chat da IA, ativar, pausar e canal WhatsApp)",
  },

  // IA, base de conhecimento e créditos
  "ai_chat:use": { module: "ai", description: "Usar o chat da aba IA" },
  "knowledge:manage": { module: "ai", description: "Consultar e editar a base de conhecimento da empresa" },
  "credits:read": { module: "ai", description: "Consultar saldo e extrato de créditos" },
  "credits:purchase": { module: "ai", description: "Pedir a compra de pacotes de créditos" },
  "onboarding:complete": { module: "ai", description: "Responder o quiz do primeiro acesso da empresa" },

  // Suporte
  "support:read": { module: "support", description: "Visualizar os chamados da própria empresa" },
  "support:create": { module: "support", description: "Abrir e responder chamados da própria empresa" },
  "support:manage": {
    module: "support",
    description: "Atender chamados de todas as empresas (equipe Azul): responder, atribuir, mudar status e notas internas",
  },

  // Central de agentes
  "agent_center:read": {
    module: "agents",
    description: "Acompanhar o que as agentes fazem: conversas do WhatsApp, atividades e indicadores",
  },
  "agent_center:reply": {
    module: "agents",
    description: "Assumir conversas das agentes, responder como humano, devolver à agente e encerrar",
  },

  // WhatsApp
  "whatsapp:read": { module: "whatsapp", description: "Visualizar o canal de WhatsApp da empresa" },
  "whatsapp:manage": { module: "whatsapp", description: "Pedir a conexão do WhatsApp e escolher as agentes do canal" },

  // Administração da plataforma (somente equipe Azul)
  "platform_orgs:manage": {
    module: "platform",
    description: "Cadastrar empresas clientes, seus usuários e contratar agentes para elas",
  },
  "platform_credits:manage": {
    module: "platform",
    description: "Lançar créditos, confirmar pedidos de compra e definir pacotes e regras de cobrança",
  },

  // Configurações
  "settings:read": { module: "settings", description: "Visualizar configurações da empresa" },
  "settings:manage": { module: "settings", description: "Alterar configurações da empresa" },

  // Auditoria
  "audit:read": { module: "audit", description: "Consultar a trilha de auditoria" },
} as const satisfies Record<string, PermissionDefinition>;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ALL_PERMISSION_KEYS = Object.keys(PERMISSIONS) as PermissionKey[];

export function isPermissionKey(value: string): value is PermissionKey {
  return Object.prototype.hasOwnProperty.call(PERMISSIONS, value);
}

/**
 * Permissões que um usuário de empresa CLIENTE pode ter. Qualquer outra é descartada
 * na sessão, mesmo que uma função personalizada a conceda (defesa contra escalonamento).
 */
export const CUSTOMER_PERMISSION_KEYS: readonly PermissionKey[] = [
  "dashboard:read",
  "leads:read",
  "leads:create",
  "leads:update",
  "leads:delete",
  "leads:convert",
  "leads:assign",
  "leads:view_all",
  "clients:read",
  "clients:create",
  "clients:update",
  "clients:delete",
  "deals:read",
  "deals:create",
  "deals:update",
  "deals:delete",
  "deals:view_all",
  "activities:read",
  "activities:create",
  "activities:update",
  "activities:delete",
  "activities:view_all",
  "org_agents:read",
  "org_agents:configure",
  "ai_chat:use",
  "knowledge:manage",
  "credits:read",
  "credits:purchase",
  "onboarding:complete",
  "support:read",
  "support:create",
  "whatsapp:read",
  "whatsapp:manage",
  "agent_center:read",
  "agent_center:reply",
];

export function splitPermissionKey(key: PermissionKey): { resource: string; action: string } {
  const [resource = "", action = ""] = key.split(":");
  return { resource, action };
}

// -----------------------------------------------------------------------------
// Funções (perfis) padrão
// -----------------------------------------------------------------------------

export const SUPERADMIN_ROLE_KEY = "superadmin";

type RoleDefinition = {
  name: string;
  description: string;
  /** "customer" = função dos usuários das empresas clientes. */
  audience?: "internal" | "customer";
  /** "*" = todas as permissões do catálogo. */
  permissions: readonly PermissionKey[] | "*";
};

const CRM_OPERATOR: readonly PermissionKey[] = [
  "dashboard:read",
  "leads:read",
  "leads:create",
  "leads:update",
  "leads:convert",
  "clients:read",
  "clients:create",
  "clients:update",
  "deals:read",
  "deals:create",
  "deals:update",
  "activities:read",
  "activities:create",
  "activities:update",
  "users:read",
];

const PLATFORM_BASE: readonly PermissionKey[] = ["dashboard:read", "clients:read", "users:read"];

const READ_ONLY_CLIENTS = PLATFORM_BASE;

export const DEFAULT_ROLES: Record<string, RoleDefinition> = {
  [SUPERADMIN_ROLE_KEY]: {
    name: "Superadministrador",
    description: "Acesso irrestrito à plataforma, inclusive a permissões futuras.",
    permissions: "*",
  },
  admin: {
    name: "Administrador",
    description: "Administra usuários, permissões e configurações da empresa.",
    permissions: "*",
  },
  sales_manager: {
    name: "Gestor comercial",
    description: "Gerencia a equipe comercial, o pipeline e a distribuição de leads.",
    permissions: [
      ...CRM_OPERATOR,
      "leads:delete",
      "leads:assign",
      "leads:view_all",
      "clients:delete",
      "deals:delete",
      "deals:view_all",
      "activities:delete",
      "activities:view_all",
      "crm_settings:manage",
      "agents:read",
    ],
  },
  sales: {
    name: "Comercial",
    description: "Atua com leads, clientes e oportunidades sob sua responsabilidade.",
    permissions: CRM_OPERATOR,
  },
  finance: {
    name: "Financeiro",
    description: "Responsável por cobranças, receitas, despesas e créditos dos clientes.",
    permissions: [...READ_ONLY_CLIENTS, "platform_credits:manage"],
  },
  operations: {
    name: "Operacional",
    description: "Acompanha projetos e implantações.",
    permissions: [...READ_ONLY_CLIENTS, "agents:read"],
  },
  support: {
    name: "Suporte",
    description: "Atende chamados e o pós-venda de todas as empresas clientes.",
    permissions: [...READ_ONLY_CLIENTS, "agents:read", "support:read", "support:create", "support:manage"],
  },
  technical: {
    name: "Técnico",
    description: "Configura e integra agentes de IA nos clientes.",
    permissions: [
      ...READ_ONLY_CLIENTS,
      "agents:read",
      "agents:sync",
      "platform_orgs:manage",
      "support:read",
      "support:create",
      "support:manage",
    ],
  },
  customer_owner: {
    name: "Gestor da empresa (cliente)",
    description: "Responsável pela empresa cliente: responde o quiz, configura as agentes, compra créditos e abre chamados.",
    audience: "customer",
    permissions: CUSTOMER_PERMISSION_KEYS,
  },
  customer_member: {
    name: "Colaborador (cliente)",
    description: "Usa o CRM da empresa cliente, consulta as agentes, acompanha a central de agentes e abre chamados.",
    audience: "customer",
    permissions: [
      ...CRM_OPERATOR.filter((key) => key !== "users:read"),
      "org_agents:read",
      "credits:read",
      "support:read",
      "support:create",
      "whatsapp:read",
      "agent_center:read",
      "agent_center:reply",
    ],
  },
};

/** Admin e superadmin têm "*", mas nunca precisam das permissões de cliente para administrar. */
export function isCustomerRole(roleKey: string): boolean {
  return DEFAULT_ROLES[roleKey]?.audience === "customer";
}

export function resolveRolePermissions(role: RoleDefinition): PermissionKey[] {
  return role.permissions === "*" ? [...ALL_PERMISSION_KEYS] : [...new Set(role.permissions)];
}
