# LUZIA

Plataforma empresarial da LuzIA: ERP + CRM com camada de integração preparada para agentes de
IA. Ambiente atual: **desenvolvimento local (localhost)**. Não há deploy, domínio ou serviço
externo configurado.

## Status

| Área | Situação |
|---|---|
| Fundação: autenticação, sessões, RBAC, auditoria, design system, navegação | Implementado |
| Equipe (usuários, funções e permissões) e Configurações | Implementado |
| CRM: leads, clientes PF/PJ, contatos, endereços, pipeline Kanban, oportunidades, atividades, anotações | Implementado |
| Dashboard com dados reais do CRM | Implementado |
| Agentes IA: catálogo, versões e integrações (espelho do cofre cerebro-obsidian) | Implementado (Fase 4) |
| Vínculo agente–cliente, Projetos, Suporte, Propostas, Contratos, Financeiro, Relatórios | **Planejado — não implementado** |
| Integrações externas (provedores de IA, e-mail, pagamentos) | **Nenhuma conectada** |

Módulos planejados aparecem no menu com indicador e uma página que descreve o escopo, sem dados
fictícios. Detalhes em [docs/modules.md](docs/modules.md) e [docs/integrations.md](docs/integrations.md).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript estrito · Tailwind CSS 4 · componentes estilo
shadcn/ui (Radix) · Lucide · React Hook Form + Zod · PostgreSQL 16 · Prisma 7 · Argon2id ·
Vitest · Playwright.

## Requisitos

- Node.js 20.19 ou superior (recomendado 22) e npm.
- PostgreSQL 16 — via Docker (`docker compose`) ou instalado localmente.

## Como executar

1. Instale as dependências (também gera o cliente Prisma):

   ```bash
   npm install
   ```

2. Crie o arquivo de ambiente e ajuste os valores:

   ```bash
   cp .env.example .env
   ```

   Gere a chave de criptografia e cole em `APP_ENCRYPTION_KEY`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Defina `SEED_ADMIN_EMAIL` (e, se quiser, `SEED_ADMIN_PASSWORD`; vazio = senha gerada e
   exibida uma única vez).

3. Suba o banco (com Docker):

   ```bash
   npm run db:up
   ```

   Sem Docker: crie os bancos `luzia` e `luzia_test` no seu PostgreSQL e ajuste
   `DATABASE_URL` / `TEST_DATABASE_URL`.

4. Aplique as migrations e o seed:

   ```bash
   npm run setup
   ```

5. Inicie a aplicação e acesse http://localhost:3000 com o superadministrador do seed:

   ```bash
   npm run dev
   ```

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Banco principal. |
| `TEST_DATABASE_URL` | Banco dos testes de integração/E2E. **É apagado pelos testes**; o nome precisa terminar em `_test`. |
| `APP_URL` | URL da aplicação. Em `https://`, o cookie de sessão passa a ser `Secure` com prefixo `__Host-`. |
| `APP_ENCRYPTION_KEY` | 32 bytes em base64 para criptografar segredos de integrações no banco. |
| `SESSION_MAX_AGE_HOURS` / `SESSION_IDLE_TIMEOUT_MINUTES` | Expiração absoluta e por inatividade da sessão. |
| `TRUST_PROXY` | `true` somente atrás de proxy reverso confiável (habilita IP real e limite por IP). |
| `SEED_ADMIN_NAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Primeiro superadministrador (usado só pelo seed). |
| `AGENTS_VAULT_PATH` | Pasta local do clone do cofre `cerebro-obsidian`. Só lida, para o catálogo de agentes. |

Nunca versione o `.env`. Nenhum segredo fica no código-fonte.

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento. |
| `npm run build` / `npm start` | Build e servidor de produção. |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript. |
| `npm run check` | Lint + typecheck + testes unitários. |
| `npm test` | Testes unitários e de integração (Vitest). |
| `npm run test:unit` | Apenas unitários (sem banco). |
| `npm run test:integration` | Integração contra `TEST_DATABASE_URL`. |
| `npm run test:e2e` | Jornada E2E (Playwright) contra o build de produção e o banco de teste. Rode `npm run build` antes ou use `E2E_BUILD=1`. |
| `npm run db:up` / `db:down` | Sobe/derruba o PostgreSQL do Docker Compose. |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma. |
| `npm run agents:import` | Sincroniza o catálogo de agentes com o cofre (`AGENTS_VAULT_PATH` ou a pasta passada após `--`). |

## Testes

- **Unitários** (`tests/unit`): CPF/CNPJ, validações, política e hash de senha, criptografia
  AES-256-GCM, tokens de sessão, RBAC e escopo, auditoria, redirecionamento seguro, formatação.
- **Integração** (`tests/integration`): login, limite de tentativas, expiração e revogação de
  sessões, leads, conversão, oportunidades, movimentação no pipeline, escopo por responsável,
  histórico e atividades — com o banco real de teste.
- **E2E** (`tests/e2e`): login → lead → conversão com oportunidade → pipeline → nova
  oportunidade → atividade → logout, no navegador.

O navegador do Playwright precisa estar instalado (`npx playwright install chromium`).

## Documentação

- [Relatório do projeto (histórico, decisões, design e configurações)](docs/relatorio-do-projeto.md)
- [Arquitetura e decisões](docs/architecture.md)
- [Banco de dados](docs/database.md)
- [Segurança](docs/security.md)
- [Módulos e status](docs/modules.md)
- [Integrações](docs/integrations.md)
