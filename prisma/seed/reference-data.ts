/**
 * Dados de referência (configuração inicial) — NÃO são dados de demonstração.
 * Todos os itens são editáveis pela interface de configurações e servem apenas
 * como ponto de partida para a operação da LuzIA.
 */

export const DEPARTMENTS = [
  { name: "Diretoria", description: "Gestão executiva da empresa" },
  { name: "Comercial", description: "Prospecção, vendas e relacionamento comercial" },
  { name: "Financeiro", description: "Contas a pagar, a receber e fluxo de caixa" },
  { name: "Operações", description: "Projetos e implantações de agentes" },
  { name: "Suporte", description: "Atendimento e pós-venda" },
  { name: "Tecnologia", description: "Desenvolvimento e integração dos agentes de IA" },
] as const;

export const LEAD_SOURCES = [
  "Site",
  "Indicação",
  "WhatsApp",
  "Instagram",
  "LinkedIn",
  "Google Ads",
  "Evento",
  "Prospecção ativa",
  "Parceiro",
  "Outros",
] as const;

export const SEGMENTS = [
  "Varejo",
  "Serviços",
  "Indústria",
  "Saúde",
  "Educação",
  "Financeiro",
  "Tecnologia",
  "Imobiliário",
  "Agronegócio",
  "Jurídico",
  "Setor público",
  "Outros",
] as const;

export const DEFAULT_PIPELINE = {
  name: "Funil comercial",
  description: "Pipeline padrão de vendas de agentes de IA e serviços LuzIA",
  stages: [
    { name: "Novo lead", kind: "OPEN", probability: 10, color: "slate" },
    { name: "Primeiro contato", kind: "OPEN", probability: 20, color: "blue" },
    { name: "Qualificação", kind: "OPEN", probability: 30, color: "indigo" },
    { name: "Reunião / diagnóstico", kind: "OPEN", probability: 40, color: "violet" },
    { name: "Proposta enviada", kind: "OPEN", probability: 60, color: "amber" },
    { name: "Negociação", kind: "OPEN", probability: 80, color: "orange" },
    { name: "Fechado / ganho", kind: "WON", probability: 100, color: "green" },
    { name: "Perdido", kind: "LOST", probability: 0, color: "red" },
  ],
} as const;

// Mantida em sincronia com `COMPANY_PROFILE_SETTING_KEY` em src/features/settings/company-profile.ts.
export const COMPANY_PROFILE_SETTING_KEY = "company.profile";

export const DEFAULT_COMPANY_PROFILE = {
  name: "LuzIA",
  legalName: null,
  document: null,
  email: null,
  phone: null,
  website: null,
} as const;

/** Chaves de permissão já distribuídas às funções padrão (controle de sincronização). */
export const RBAC_KNOWN_PERMISSIONS_SETTING_KEY = "rbac.known_permissions";
