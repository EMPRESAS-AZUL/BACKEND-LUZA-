# Banco de dados

PostgreSQL 16 com Prisma 7 (gerador `prisma-client`, saída em `src/generated/prisma`, adapter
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

## Migrations

```bash
npm run db:migrate   # desenvolvimento: cria/aplica migrations (prisma migrate dev)
npm run db:deploy    # aplica migrations existentes (prisma migrate deploy)
npm run db:generate  # regenera o cliente Prisma
```

Toda alteração de esquema deve gerar uma nova migration versionada; não edite migrations já
aplicadas.

### Supabase

O PostgreSQL de produção pode ser um projeto Supabase. Copie as URLs em
**Project Settings → Database → Connect** e defina-as no ambiente (nunca no código):

- `DATABASE_URL`: pooler em modo transação (porta `6543`), usado pela aplicação.
- `DIRECT_URL`: pooler em modo sessão (porta `5432`) ou conexão direta, usado pela CLI do Prisma
  (`prisma.config.ts` dá preferência a ela). Sem `DIRECT_URL`, a CLI usa `DATABASE_URL`.

Depois rode `npm run db:deploy` e `npm run db:seed`. O `.mcp.json` da raiz configura o MCP do
Supabase **somente leitura** para consultas pelo Claude Code (autentique com `claude /mcp`).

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
