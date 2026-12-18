-- =============================================================================
-- Descrições das tabelas e schema "painel" com visões de leitura.
--
-- 1. COMMENT ON TABLE: cada tabela ganha uma descrição em português (aparece no
--    editor de tabelas do Supabase e em ferramentas de banco).
-- 2. Schema "painel": visões só de leitura que juntam logins, empresas e funções num
--    formato fácil de consultar. Não expõe hash de senha nem token. O schema não é
--    publicado pela API do Supabase e as roles anon/authenticated não têm acesso.
-- 3. Fixa o search_path da função de auditoria (aviso do linter do Supabase).
-- =============================================================================

-- Logins e acesso -------------------------------------------------------------
COMMENT ON TABLE "users" IS 'Logins: uma linha por pessoa que entra no sistema (equipe Azul ou empresa cliente). Senha só como hash Argon2id.';
COMMENT ON TABLE "roles" IS 'Funções de acesso (ex.: Superadministrador, Comercial, Gestor da empresa cliente).';
COMMENT ON TABLE "permissions" IS 'Catálogo de permissões (módulo:ação), sincronizado pelo seed.';
COMMENT ON TABLE "role_permissions" IS 'Quais permissões cada função tem.';
COMMENT ON TABLE "user_roles" IS 'Quais funções cada login tem.';
COMMENT ON TABLE "sessions" IS 'Sessões de login ativas (só o hash SHA-256 do token).';
COMMENT ON TABLE "login_attempts" IS 'Tentativas de login (sucesso/falha), usadas contra força bruta.';
COMMENT ON TABLE "user_preferences" IS 'Preferências de tela de cada login (tema, densidade, menu).';
COMMENT ON TABLE "departments" IS 'Departamentos da equipe Azul.';

-- Empresas (multiempresa) -----------------------------------------------------
COMMENT ON TABLE "organizations" IS 'Empresas: a plataforma (Azul, kind=PLATFORM) e cada empresa cliente (kind=CUSTOMER). Todo dado de negócio pertence a uma empresa.';
COMMENT ON TABLE "organization_profiles" IS 'Respostas do questionário de boas-vindas de cada empresa cliente.';
COMMENT ON TABLE "knowledge_entries" IS 'Base de conhecimento da empresa usada pelos agentes (gerada no onboarding ou editada).';
COMMENT ON TABLE "whatsapp_channels" IS 'Canal de WhatsApp de cada empresa (situação da conexão).';

-- Agentes e IA ----------------------------------------------------------------
COMMENT ON TABLE "agents" IS 'Catálogo de agentes do Grupo Azul, espelhado do cofre cerebro-obsidian.';
COMMENT ON TABLE "agent_revisions" IS 'Histórico de versões de cada agente do catálogo.';
COMMENT ON TABLE "agent_syncs" IS 'Cada sincronização do catálogo com o cofre.';
COMMENT ON TABLE "organization_agents" IS 'Agentes contratados por cada empresa, com a configuração dela.';
COMMENT ON TABLE "organization_agent_revisions" IS 'Histórico de edições da configuração dos agentes contratados.';
COMMENT ON TABLE "ai_conversations" IS 'Conversas de um login com um agente contratado.';
COMMENT ON TABLE "ai_messages" IS 'Mensagens das conversas com os agentes.';

-- Créditos --------------------------------------------------------------------
COMMENT ON TABLE "credit_packages" IS 'Pacotes de créditos à venda.';
COMMENT ON TABLE "credit_orders" IS 'Pedidos de compra de créditos (pagamento confirmado manualmente).';
COMMENT ON TABLE "credit_transactions" IS 'Extrato de créditos de cada empresa (entradas e consumos).';

-- Suporte ---------------------------------------------------------------------
COMMENT ON TABLE "support_tickets" IS 'Chamados de suporte com prazos de SLA.';
COMMENT ON TABLE "support_messages" IS 'Mensagens dos chamados (internas ou visíveis ao cliente).';

-- CRM -------------------------------------------------------------------------
COMMENT ON TABLE "leads" IS 'Leads do CRM de cada empresa.';
COMMENT ON TABLE "clients" IS 'Clientes (PF/PJ) do CRM de cada empresa.';
COMMENT ON TABLE "client_contacts" IS 'Pessoas de contato dos clientes.';
COMMENT ON TABLE "client_addresses" IS 'Endereços dos clientes.';
COMMENT ON TABLE "lead_sources" IS 'Origens de lead configuráveis por empresa.';
COMMENT ON TABLE "segments" IS 'Segmentos de mercado configuráveis por empresa.';
COMMENT ON TABLE "pipelines" IS 'Funis de venda de cada empresa.';
COMMENT ON TABLE "pipeline_stages" IS 'Etapas de cada funil.';
COMMENT ON TABLE "deals" IS 'Oportunidades de venda.';
COMMENT ON TABLE "deal_stage_changes" IS 'Histórico de mudança de etapa das oportunidades.';
COMMENT ON TABLE "activities" IS 'Atividades (ligação, reunião, tarefa) ligadas a lead, cliente ou oportunidade.';
COMMENT ON TABLE "notes" IS 'Anotações ligadas a lead, cliente ou oportunidade.';

-- Sistema ---------------------------------------------------------------------
COMMENT ON TABLE "audit_logs" IS 'Trilha de auditoria (somente inclusão; alteração e exclusão são bloqueadas).';
COMMENT ON TABLE "notifications" IS 'Notificações internas de cada login.';
COMMENT ON TABLE "system_settings" IS 'Configurações gerais em JSON por chave.';

-- Função de auditoria com search_path fixo -------------------------------------
ALTER FUNCTION luzia_audit_logs_immutable() SET search_path = '';

-- Schema painel ----------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS painel;
COMMENT ON SCHEMA painel IS 'Visões só de leitura para consulta (logins, empresas, funções). Não é exposto pela API.';

CREATE VIEW painel.empresas AS
SELECT
  o.id,
  o.slug,
  CASE o.kind WHEN 'PLATFORM' THEN 'Plataforma (Azul)' ELSE 'Empresa cliente' END AS tipo,
  o.name AS razao_social,
  o.trade_name AS nome_fantasia,
  o.document AS cnpj_cpf,
  o.email,
  o.phone AS telefone,
  CASE o.status WHEN 'ACTIVE' THEN 'Ativa' ELSE 'Suspensa' END AS situacao,
  (o.onboarding_completed_at IS NOT NULL) AS boas_vindas_concluidas,
  o.credit_balance AS saldo_creditos,
  (SELECT count(*) FROM public.users u WHERE u.organization_id = o.id AND u.deleted_at IS NULL) AS logins,
  (SELECT count(*) FROM public.organization_agents a WHERE a.organization_id = o.id) AS agentes_contratados,
  (SELECT w.status::text FROM public.whatsapp_channels w WHERE w.organization_id = o.id) AS whatsapp,
  o.created_at AS criada_em
FROM public.organizations o;
COMMENT ON VIEW painel.empresas IS 'Empresas cadastradas com contagem de logins, agentes, créditos e WhatsApp.';

CREATE VIEW painel.logins AS
SELECT
  u.id,
  u.name AS nome,
  u.email,
  o.name AS empresa,
  CASE o.kind WHEN 'PLATFORM' THEN 'Plataforma (Azul)' ELSE 'Empresa cliente' END AS tipo_empresa,
  (SELECT string_agg(r.name, ', ' ORDER BY r.name) FROM public.user_roles ur JOIN public.roles r ON r.id = ur.role_id WHERE ur.user_id = u.id) AS funcoes,
  d.name AS departamento,
  u.job_title AS cargo,
  CASE u.status WHEN 'ACTIVE' THEN 'Ativo' WHEN 'INACTIVE' THEN 'Inativo' ELSE 'Bloqueado' END AS situacao,
  u.must_change_password AS precisa_trocar_senha,
  u.last_login_at AS ultimo_acesso,
  (SELECT count(*) FROM public.sessions s WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > now()) AS sessoes_ativas,
  u.created_at AS criado_em,
  u.deleted_at AS removido_em
FROM public.users u
JOIN public.organizations o ON o.id = u.organization_id
LEFT JOIN public.departments d ON d.id = u.department_id;
COMMENT ON VIEW painel.logins IS 'Todos os logins com empresa, funções e situação. Sem senha nem token.';

CREATE VIEW painel.funcoes AS
SELECT
  r.key AS chave,
  r.name AS nome,
  r.description AS descricao,
  r.is_system AS padrao_do_sistema,
  (SELECT count(*) FROM public.role_permissions rp WHERE rp.role_id = r.id) AS permissoes,
  (SELECT count(*) FROM public.user_roles ur WHERE ur.role_id = r.id) AS logins
FROM public.roles r;
COMMENT ON VIEW painel.funcoes IS 'Funções de acesso com número de permissões e de logins.';

CREATE VIEW painel.tentativas_login AS
SELECT
  la.created_at AS quando,
  la.email,
  la.success AS sucesso,
  la.reason AS motivo,
  la.ip_address AS ip
FROM public.login_attempts la;
COMMENT ON VIEW painel.tentativas_login IS 'Tentativas de login (últimos 30 dias, pela retenção da tabela).';

-- Sem acesso para as roles públicas do Supabase (no Postgres local elas não existem).
DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA painel FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA painel FROM %I', r);
    END IF;
  END LOOP;
END
$$;
