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

  // Agentes IA (catálogo espelhado do cofre; a LuzIA não executa agentes)
  "agents:read": { module: "agents", description: "Visualizar o catálogo de agentes de IA, versões e integrações" },
  "agents:sync": {
    module: "agents",
    description: "Sincronizar o catálogo de agentes com o cofre de conhecimento (somente leitura do cofre)",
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

const READ_ONLY_CLIENTS: readonly PermissionKey[] = ["dashboard:read", "clients:read", "users:read"];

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
    description: "Responsável por cobranças, receitas e despesas.",
    permissions: READ_ONLY_CLIENTS,
  },
  operations: {
    name: "Operacional",
    description: "Acompanha projetos e implantações.",
    permissions: [...READ_ONLY_CLIENTS, "agents:read"],
  },
  support: {
    name: "Suporte",
    description: "Atende chamados e o pós-venda.",
    permissions: [...READ_ONLY_CLIENTS, "agents:read"],
  },
  technical: {
    name: "Técnico",
    description: "Configura e integra agentes de IA nos clientes.",
    permissions: [...READ_ONLY_CLIENTS, "agents:read", "agents:sync"],
  },
};

export function resolveRolePermissions(role: RoleDefinition): PermissionKey[] {
  return role.permissions === "*" ? [...ALL_PERMISSION_KEYS] : [...new Set(role.permissions)];
}
