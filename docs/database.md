# Banco de dados

PostgreSQL (16 no Docker local, 17 no Supabase de produção) com Prisma 7 (gerador `prisma-client`, saída em `src/generated/prisma`, adapter
`@prisma/adapter-pg`). O esquema está em `prisma/schema.prisma` e as migrations versionadas em
`prisma/migrations/`.

## Convenções

- Modelos em PascalCase; tabelas e colunas em `snake_case` (`@@map` / `@map`).
- Identificadores **UUID v7** (ordenáveis no tempo). Registros comerciais também têm um número
  sequencial legível (`number`), exibido como `LD-000001`, `CL-000001`, `OP-000001`.
- Datas com fuso (`timestamptz`). Datas sem horário (ex.: previsão de fechamento) usam `date`
  e são tratadas como meia-noite UTC. Datas com horário digitadas na interface são
  interpretadas no fuso de Brasília (UTC−03:00).
- Valores monetários em `numeric(14,2)` (nunca ponto flutuante).
- Leads, clientes e oportunidades usam **exclusão lógica** (`deleted_at`); usuários nunca são
  apagados fisicamente — são desativados — para preservar auditoria e histórico.

## Modelos

### Núcleo
| Tabela | Conteúdo |
|---|---|
| `users` | Colaboradores (e-mail único em minúsculas, hash Argon2id, status, departamento). |
| `roles`, `permissions`, `role_permissions`, `user_roles` | RBAC: funções, catálogo de permissões e atribuições. |
| `sessions` | Sessões ativas (hash SHA-256 do token, expiração, último acesso, IP, user agent, revogação). |
| `login_attempts` | Tentativas de login para o limite contra força bruta (retenção de 30 dias). |
| `user_preferences` | Tema, densidade e painel recolhido, por usuário. |
| `audit_logs` | Trilha de auditoria (ação, entidade, resumo, diferença de campos, metadados sem segredos). |
| `notifications` | Notificações internas (sino da topbar). |
| `system_settings` | Configurações em JSON por chave (ex.: perfil da empresa). |
| `departments` | Departamentos da equipe. |

### CRM
| Tabela | Conteúdo |
|---|---|
| `lead_sources`, `segments` | Catálogos configuráveis (origem do lead, segmento). |
| `leads` | Leads com status, responsável, origem, conversão (`client_id`, `converted_at`). |
| `clients` | Clientes PF/PJ com documento, contatos de referência, status e responsável. |
| `client_contacts` | Pessoas de contato (principal, decisor). |
| `client_addresses` | Endereços (CEP, UF, tipo). |
| `pipelines`, `pipeline_stages` | Pipeline padrão e etapas (tipo em andamento/ganho/perdido, probabilidade, cor, posição). |
| `deals` | Oportunidades: cliente e/ou lead, etapa, valor, probabilidade, status, fechamento, motivo de perda, posição no Kanban. |
| `deal_stage_changes` | Histórico de movimentação entre etapas. |
| `activities` | Atividades (tipo, assunto, prazo, status, responsável) vinculadas a lead/cliente/oportunidade. |
| `notes` | Anotações vinculadas a lead, cliente ou oportunidade. |

A posição dos cartões no Kanban é um número de ponto flutuante calculado entre os vizinhos
(`afterId`/`beforeId`), o que evita reescrever a coluna inteira a cada movimento.

### Agentes IA
| Tabela | Conteúdo |
|---|---|
| `agents` | Catálogo espelhado do cofre: slug (pasta da ficha), nome, setor, empresa, cabeçalho, onde atua, o que faz, dono humano, status e situação original, regras ativas, assuntos recebidos, ficha e data da ficha, versão, hash do conteúdo, `removed_from_source_at`. |
| `agent_revisions` | Uma linha por versão de cada agente, com os campos importados e a diferença para a versão anterior. |
| `agent_syncs` | Cada leitura do cofre: status, commit lido, autor (ou terminal), contagens e erro. |

O texto das regras não é armazenado. Agentes nunca são apagadas pela sincronização.

### Central de agentes
| Tabela | Conteúdo |
|---|---|
| `agent_conversations` | Conversas do WhatsApp por empresa: contato (nome, telefone E.164 sem "+"), agente, id externo (único por empresa), status (`OPEN`, `WAITING_HUMAN`, `CLOSED`), quem responde (`AGENT`/`HUMAN`), humano responsável, lead do CRM, resumo da agente, não lidas e última mensagem. |
| `agent_conversation_messages` | Mensagens de cada conversa: autor (`CONTACT`, `AGENT`, `HUMAN`, `SYSTEM`), texto, id externo (idempotência) e entrega (`RECEIVED`, `PENDING` até o runtime enviar, `SENT`, `DELIVERED`, `READ`, `FAILED`). |
| `agent_events` | Linha do tempo: conversa iniciada/encerrada, pedido de humano, humano assumiu, devolvida à agente, lead criado, atividade agendada, erro, registro. |
| `agent_runtime_keys` | Chave do runtime das agentes por empresa (uma ativa): só o SHA-256 e o prefixo; data de uso e revogação. |

A LuzIA é o painel de controle; quem conversa no WhatsApp é o runtime das agentes, que grava
aqui pela API `/api/v1/agent-runtime/*` (ver [integrations.md](integrations.md)).

## Migrations

```bash
npm run db:migrate   # desenvolvimento: cria/aplica migrations (prisma migrate dev)
npm run db:deploy    # aplica migrations existentes (prisma migrate deploy)
npm run db:generate  # regenera o cliente Prisma
```

Toda alteração de esquema deve gerar uma nova migration versionada; não edite migrations já
aplicadas.

### Supabase (produção)

Projeto **LUZA-IA's Project** (ref `hcvtviqaelqvpvuaxoyq`, região us-east-1, Postgres 17).
Estado em 18/12/2026: todas as migrations aplicadas (o `_prisma_migrations` tem os mesmos
checksums dos arquivos, então `npm run db:deploy` não reaplica nada) e os dados do seed
carregados — permissões, funções, departamentos, cadastros do CRM da Azul, configurações e o
primeiro superadministrador (`admin@luzia.local`, com troca de senha obrigatória no 1º acesso).

Conexão (copie as URLs em **Project Settings → Database → Connect**; nunca no código):

- `DATABASE_URL`: pooler em modo transação (porta `6543`), usado pela aplicação.
- `DIRECT_URL`: pooler em modo sessão (porta `5432`) ou conexão direta, usado pela CLI do Prisma
  (`prisma.config.ts` dá preferência a ela). Sem `DIRECT_URL`, a CLI usa `DATABASE_URL`.

Segurança:

- **RLS ligado em todas as tabelas, sem políticas** (`20261218120000_enable_rls`): a Data API do
  Supabase (chaves anon/authenticated) não lê nem grava nada. O backend conecta como `postgres`,
  que ignora RLS. **Toda tabela nova precisa de `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` na
  própria migration.**
- O schema `painel` não é exposto pela API e as roles anon/authenticated não têm acesso a ele.

O `.mcp.json` da raiz configura o MCP do Supabase **somente leitura** para consultas pelo Claude
Code (autentique com `claude /mcp`).

## Logins e empresas

```mermaid
erDiagram
  organizations ||--o{ users : "tem logins"
  organizations ||--o| organization_profiles : "quiz de boas-vindas"
  organizations ||--o| whatsapp_channels : "canal"
  organizations ||--o{ organization_agents : "agentes contratadas"
  organizations ||--o{ credit_transactions : "extrato de créditos"
  users ||--o{ user_roles : ""
  roles ||--o{ user_roles : ""
  roles ||--o{ role_permissions : ""
  permissions ||--o{ role_permissions : ""
  users ||--o{ sessions : "sessões"
  users ||--o| user_preferences : ""
```

**Empresas (`organizations`).** Há dois tipos:

| `kind` | Quem é | Como entra |
|---|---|---|
| `PLATFORM` | Azul Soluções Empresariais (id fixo `01940000-0000-7000-8000-000000000001`), a equipe interna | Criada pela migration `multi_tenant` |
| `CUSTOMER` | Cada empresa cliente que contrata a LuzIA | Tela **Admin → Clientes** (`createCustomerOrganization`) |

Quando uma empresa cliente é cadastrada, na mesma transação o sistema cria: a empresa, os
cadastros do CRM dela (10 origens, 12 segmentos e o funil de 8 etapas), o canal de WhatsApp
(`NOT_CONNECTED`) e o login do gestor (função `customer_owner`) com **senha provisória exibida uma
única vez** e `must_change_password = true`. No primeiro acesso o gestor troca a senha e responde o
quiz de boas-vindas (`organization_profiles` → `knowledge_entries`). Todo dado de negócio (leads,
clientes, oportunidades, agentes, créditos, chamados) tem `organization_id`, e o backend sempre
filtra por ele.

**Logins (`users`).** Uma linha por pessoa, de qualquer empresa. E-mail único no sistema inteiro,
senha só como hash Argon2id. Ninguém é apagado (`status` e `deleted_at` desativam).

| Tabela | Papel no login |
|---|---|
| `users` | Quem entra: nome, e-mail, hash da senha, empresa, situação, troca de senha obrigatória, último acesso |
| `roles` / `user_roles` | Função de cada login (pode ter mais de uma) |
| `permissions` / `role_permissions` | 46 permissões `módulo:ação` e quais funções as têm |
| `sessions` | Sessões abertas (hash SHA-256 do token, expiração, revogação) |
| `login_attempts` | Tentativas de login para o bloqueio contra força bruta |
| `user_preferences` | Tema, densidade e menu |

Funções padrão (o seed mantém em sincronia com `src/core/permissions/catalog.ts`):

| Chave | Nome | Para |
|---|---|---|
| `superadmin` | Superadministrador | Equipe Azul — tudo |
| `admin` | Administrador | Equipe Azul — usuários, permissões, configurações |
| `sales_manager` | Gestor comercial | Equipe Azul |
| `sales` | Comercial | Equipe Azul |
| `finance` | Financeiro | Equipe Azul — créditos e cobrança |
| `operations` | Operacional | Equipe Azul |
| `support` | Suporte | Equipe Azul — chamados de todas as empresas |
| `technical` | Técnico | Equipe Azul — agentes e cadastro de empresas |
| `customer_owner` | Gestor da empresa (cliente) | Responsável pela empresa cliente |
| `customer_member` | Colaborador (cliente) | Demais pessoas da empresa cliente |

### Painel de consulta (schema `painel`)

Visões só de leitura criadas pela migration `20261218130000_painel_e_descricoes` (sem hash de
senha nem token). No Supabase, aparecem no **Table Editor** ao escolher o schema `painel`:

| Visão | Mostra |
|---|---|
| `painel.logins` | Cada login com empresa, funções, departamento, situação, troca de senha pendente, último acesso, sessões ativas |
| `painel.empresas` | Cada empresa com tipo, documento, situação, boas-vindas concluídas, saldo de créditos, nº de logins e de agentes, WhatsApp |
| `painel.funcoes` | Cada função com nº de permissões e de logins |
| `painel.tentativas_login` | Tentativas de login (sucesso, motivo, IP) |

Todas as tabelas também têm descrição em português (`COMMENT ON TABLE`), visível no editor.

### O que não vem do git

- **Catálogo de agentes** (`agents`): é lido do cofre `cerebro-obsidian` (`AGENTS_VAULT_PATH`),
  que não está neste repositório. No Supabase ele fica vazio até a primeira sincronização
  (`npm run agents:import` ou o botão em Admin → Agentes).
- **Pacotes de créditos** (`credit_packages`): cadastrados pela tela de créditos da plataforma.
- **Empresas clientes e seus logins**: criados pela aplicação, nunca por seed.

## Seed

`npm run db:seed` (`prisma/seed/index.ts`) é idempotente e cria:

- o catálogo de permissões e as funções padrão (sincronizados com `src/core/permissions/catalog.ts`);
- departamentos, origens de lead, segmentos, o pipeline padrão com 8 etapas e o perfil da
  empresa apenas com o nome "LuzIA" (dados de referência, não dados de negócio);
- o primeiro superadministrador a partir de `SEED_ADMIN_*`. Se `SEED_ADMIN_PASSWORD` ficar
  vazio, uma senha forte é gerada e exibida uma única vez no terminal.

O seed **não cria leads, clientes ou oportunidades de exemplo**.

## Banco de testes

Os testes de integração e E2E usam `TEST_DATABASE_URL`. Antes de cada execução o banco é
migrado, todas as tabelas são esvaziadas e o seed é aplicado (`tests/support/test-database.ts`).
Por segurança, a preparação **recusa qualquer banco cujo nome não termine em `_test`**.
Com Docker, o banco `luzia_test` é criado automaticamente na primeira inicialização do volume
(`docker/postgres/init/01-create-test-db.sql`).
