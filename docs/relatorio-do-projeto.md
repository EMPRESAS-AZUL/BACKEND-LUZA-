# LuzIA — Relatório do projeto e da sessão de desenvolvimento

> Situação em **17/12/2026** · repositório `admazulse-a11y/LUZIA` (privado) · branch
> `claude/awesome-babbage-twc5hy` · último commit de código `b3d6043`.
>
> Este documento junta, num lugar só, o que foi pedido, o que foi construído, o raciocínio por
> trás das escolhas, a estrutura, o design, todas as configurações e o histórico da conversa em
> que o projeto foi desenvolvido. Os detalhes de cada tema continuam nos documentos específicos
> (links ao longo do texto).

## Índice

1. [Resumo](#1-resumo)
2. [Linha do tempo da conversa](#2-linha-do-tempo-da-conversa)
3. [O pedido original: escopo e regras](#3-o-pedido-original-escopo-e-regras)
4. [Raciocínio e decisões](#4-raciocínio-e-decisões)
5. [Stack e versões](#5-stack-e-versões)
6. [Estrutura do projeto](#6-estrutura-do-projeto)
7. [Banco de dados](#7-banco-de-dados)
8. [Autenticação, permissões e segurança](#8-autenticação-permissões-e-segurança)
9. [Módulos e funcionalidades](#9-módulos-e-funcionalidades)
10. [Design](#10-design)
11. [Configurações completas](#11-configurações-completas)
12. [Testes e qualidade](#12-testes-e-qualidade)
13. [Como rodar no seu computador (Windows)](#13-como-rodar-no-seu-computador-windows)
14. [Ambiente desta sessão (nuvem)](#14-ambiente-desta-sessão-nuvem)
15. [Pendências e próximos passos](#15-pendências-e-próximos-passos)
16. [Texto para continuar numa sessão local](#16-texto-para-continuar-numa-sessão-local)
17. [Histórico de commits](#17-histórico-de-commits)

---

## 1. Resumo

**O que é:** plataforma interna da LuzIA — ERP + CRM com uma camada preparada para conectar os
agentes de IA da empresa. Roda **somente em localhost**; não há deploy, domínio nem nuvem
configurados.

**Pronto (Fases 1, 2 e 3):**

- Fundação: login com sessões no banco, Argon2id, limite de tentativas, RBAC verificado no
  servidor, escopo de propriedade, auditoria, CSP, CSRF, criptografia preparada para segredos.
- Visual: design system com a paleta fornecida, temas claro/escuro/sistema, densidade, layout
  com topbar, rail e painel recolhível, busca global e atalhos de teclado.
- CRM: leads, clientes PF/PJ (contatos e endereços), pipeline Kanban com arrastar e soltar,
  oportunidades, atividades, anotações e histórico.
- Equipe (usuários, funções e permissões) e Configurações (preferências, empresa, CRM,
  auditoria).
- Visão geral (dashboard) com indicadores calculados do banco.

**Verificado:** lint, typecheck e build sem erros; **77 testes Vitest** (54 unitários + 23 de
integração com banco real) e **8 testes E2E** Playwright, todos passando.

**Não pronto (Fases 4, 5 e 6):** Agentes IA, Projetos/Implantações, Suporte, Propostas,
Contratos, Financeiro e Relatórios. Esses itens aparecem no menu como **"Planejado"**, com uma
página que explica o escopo — sem dados e sem simular nada.

**Integrações externas:** nenhuma conectada (sem IA, e-mail, pagamento ou webhooks).

---

## 2. Linha do tempo da conversa

| # | Pedido | O que foi feito |
|---|---|---|
| 1 | **"PROMPT MESTRE — LUZIA"**: construir a plataforma em 7 fases, só em localhost. | Planejamento em fases; execução das Fases 1, 2 e 3, mais a etapa de qualidade (testes) e a documentação. Seis commits de trabalho (ver [§17](#17-histórico-de-commits)). |
| 2 | Comandos de setup do GitHub (`git init`, `README.md` com "# LUZIA", push para `main`). | Repositório inicializado e enviado (`76be3b4` em `main`). O desenvolvimento seguiu no branch `claude/awesome-babbage-twc5hy`. |
| 3 | "o que foi feito (resumidamente)" | Resumo do estado das Fases 1–3. |
| 4 | "preciso do localhost na lateral (preview)" | O painel lateral não abre o `localhost` de um container na nuvem. Foi gerada uma **galeria HTML com 23 capturas reais** do app rodando (tema claro, escuro e celular). Ajustes: tema escuro aplicado só na captura (sem alterar a preferência salva), selo de desenvolvimento do Next oculto, pipeline rolado até a coluna com a oportunidade. |
| 5 | "onde eu colocaria essas credenciais?" | Explicado: e-mail e senha vão na tela de login. **Correção:** a senha de desenvolvimento usada no container não existe no seu computador; lá a senha vem de `SEED_ADMIN_PASSWORD` no `.env` (ou é gerada e mostrada uma vez no terminal). |
| 6 | "onde eu colocaria isso? terminal?" | Passo a passo no terminal: pré-requisitos (Git, Node, Docker), repositório privado (login no GitHub), comandos um a um. |
| 7 | Print do navegador com "A conexão com localhost foi recusada". | Diagnóstico: o `npm run dev` não estava rodando no seu computador. Armadilhas do PowerShell: `&&` não funciona no Windows PowerShell 5.1; política de execução de scripts pode bloquear o `npm`. |
| 8 | "se for pelo console claude iria?" | Sim, desde que o Claude rode **no seu computador** (Claude Desktop, aba Code, ou Claude Code no terminal). Esta sessão roda na nuvem e não alcança o seu Windows. |
| 9 | "como faço pra essa conversa se conectar com o executável?" | A pasta **Documents** do computador **DESKTOP-VIH2CJ8** está na sua lista de Remote Control, mas usar um computador Windows a partir de uma sessão na nuvem não está disponível para a conta no momento. Solução: abrir uma sessão local e continuar a partir do branch (texto de transição em [§16](#16-texto-para-continuar-numa-sessão-local)). |
| 10 | "consegue fazer por extensão do google?" | A extensão do Claude para Chrome não está conectada a esta sessão, e ela só controla páginas do navegador — não roda terminal, então não liga o servidor. Serve depois, para testar as telas com o app já rodando. |
| 11 | "me diga o passo a passo" | Passo a passo completo para Windows com o Claude Desktop (resumido em [§13](#13-como-rodar-no-seu-computador-windows)). |
| 12 | "Me dê o .md do que foi feito até agora…" | Este documento. |

Evento de ambiente: o servidor de desenvolvimento que rodava no container foi encerrado ao
atingir o tempo máximo de execução em segundo plano. Não afeta o código nem a galeria.

---

## 3. O pedido original: escopo e regras

### Papel e entrega
Atuar como arquiteto de software sênior e construir a plataforma empresarial da LuzIA (ERP +
CRM + camada de integração para agentes de IA), em **localhost**, sem publicar, implantar ou
configurar domínio.

### Stack pedida
Next.js (App Router), React, TypeScript estrito, Tailwind, componentes no estilo shadcn/ui,
ícones Lucide, formulários com validação, PostgreSQL + Prisma com migrations, autenticação com
sessões e RBAC, Docker Compose, `.env.example`, seed e README.

### Regras sobre IA (literais)
- "Não desenvolver agora um novo mecanismo de IA."
- "Não inventar funcionalidades de agentes que não foram fornecidas."
- "Não criar integrações fictícias com APIs."
- "Não substituir estruturas de IA existentes."
- "Não acoplar o CRM diretamente a um fornecedor de IA."
- "Criar interfaces, contratos, serviços e pontos de integração para conectar os agentes
  posteriormente."

### Regras sobre dados e honestidade (literais)
- "Não utilize dados fictícios como se fossem dados reais."
- "Não crie funcionalidades apenas para preencher telas."
- "Não esconda erros com valores fixos, respostas simuladas ou comportamentos artificiais."
- "Sempre que uma funcionalidade ainda não possuir integração real, deixe isso explícito na
  interface e na documentação."

### Regras de segurança (literais)
- "Nunca armazenar chaves secretas diretamente no código. Nunca expor credenciais no
  front-end. Utilizar variáveis de ambiente. Preparar criptografia adequada para segredos
  armazenados no banco. Evitar registrar tokens e senhas em logs. Preparar rotação de
  credenciais."
- "Não conectar serviços externos sem credenciais e autorização."
- "Não afirmar que o sistema é invulnerável."
- "Não faça alterações destrutivas sem necessidade."
- Também pedidos: Argon2, cookies HttpOnly, CSRF, expiração de sessão, limite de tentativas de
  login, RBAC no servidor, verificação de propriedade, uploads fora da pasta pública, auditoria
  sem segredos, LGPD.

### Módulos pedidos
Dashboard · CRM (leads, clientes PF/PJ, pipeline Kanban, atividades) · Agentes IA ·
Projetos/Implantações · Propostas (PDF) e Contratos · Financeiro · Suporte (SLA) ·
Equipe/RBAC com os perfis Superadministrador, Administrador, Gestor comercial, Comercial,
Financeiro, Operacional, Suporte e Técnico · Relatórios · Configurações.

### Design pedido
Paleta fornecida (ver [§10](#10-design)); topbar ~46px, rail ~58px, painel ~236px recolhível;
temas claro, escuro e sistema; densidade ajustável; atalhos `Ctrl+K`, `Ctrl+B`, `/` e `Esc`;
respeitar redução de movimento; **"Não reproduza o Crédito 360."**

### Processo pedido
Fases: 1 Fundação · 2 Visual · 3 CRM · 4 Agentes e Operação · 5 Comercial e Administrativo ·
6 Gestão · 7 Qualidade. Testes unitários, de integração e E2E. Corrigir TypeScript, lint, build
e execução antes de concluir uma etapa; nunca afirmar que algo funciona sem verificar. Ao fim de
cada etapa, relatar o que foi feito, arquivos, testes, erros, pendências e como executar.

---

## 4. Raciocínio e decisões

### 4.1 Princípios que guiaram o trabalho

1. **O estado real sempre visível.** O que não existe aparece como "Planejado"; o dashboard
   mostra números calculados do banco ou estados vazios; o seed cria apenas dados de referência
   (funções, etapas do funil, departamentos), nunca leads ou clientes de exemplo.
2. **Segurança decidida no servidor.** Toda página, Server Action e rota de API verifica
   permissão e escopo. Esconder botões na interface é só conveniência.
3. **Regras de negócio fora do framework.** Os serviços recebem um `Actor` explícito e não
   dependem do Next.js — por isso são testados diretamente contra um banco real.
4. **Uma fonte de verdade para cada coisa.** O mesmo esquema Zod valida formulário e servidor;
   `src/navigation/modules.ts` define menu, permissões e status; `catalog.ts` define as
   permissões; a auditoria é a origem do histórico exibido nos registros.
5. **Preparar para produção sem implantar.** HTTPS, cookie `__Host-`, proxy confiável e
   rotação de chaves estão previstos por configuração, mas nada foi publicado.
6. **IA desacoplada.** O CRM não conhece fornecedor de IA. A Fase 4 entra por contratos
   (interfaces) e adaptadores, com estado "pendente/não conectado" até existir credencial real.

### 4.2 Por que esta arquitetura e esta stack

- **Monolito modular em vez de microsserviços:** uma equipe, um banco e operações que precisam
  de transação (ex.: converter lead em cliente + oportunidade + auditoria). Cada módulo fica
  isolado em `src/features/<módulo>`, o que permite separar no futuro se for preciso.
- **Next.js App Router com Server Components e Server Actions:** um único código para tela e
  servidor, com autenticação e autorização executadas no servidor em cada requisição.
- **Prisma 7 + PostgreSQL:** migrations versionadas, tipos gerados a partir do esquema,
  `numeric` para dinheiro e `timestamptz` para datas.
- **Sessões no banco em vez de JWT:** permitem revogar na hora (logout, desativação, "encerrar
  sessões") e reler permissões a cada requisição.
- **Argon2id:** recomendação atual da OWASP para hash de senhas.

### 4.3 Decisões registradas

| # | Decisão | Motivo |
|---|---|---|
| 1 | `cacheComponents` desligado. | Todas as telas dependem do usuário e de permissões; renderização dinâmica evita servir dados de um usuário a outro por cache. |
| 2 | CSP com nonce e `style-src 'unsafe-inline'`. | Scripts só com nonce; estilos inline são necessários aos componentes de posicionamento (Radix). |
| 3 | Limite de login por IP só com `TRUST_PROXY=true`. | Sem proxy confiável, `X-Forwarded-For` pode ser forjado; o limite por e-mail vale sempre. |
| 4 | Fuso fixo America/Sao_Paulo (UTC−03:00) para datas digitadas. | Operação no Brasil, sem horário de verão desde 2019. Colunas `date` ficam em UTC à meia-noite. |
| 5 | Registro de argumentos de Server Functions desativado. | O Next.js registraria no terminal senhas enviadas por formulários. |
| 6 | Sessão carrega o mínimo de dados do usuário. | LGPD (minimização); permissões são relidas do banco a cada requisição. |
| 7 | Kanban mostra ganho/perdido só dos últimos 30 dias. | Mantém as colunas finais legíveis; a lista de oportunidades mostra tudo. |
| 8 | "Atrasada" calculada na consulta, não na renderização. | Evita divergência entre servidor e cliente. |
| 9 | Formulários de edição remontam quando `updatedAt` muda. | Depois de uma alteração feita fora do formulário (ex.: troca de etapa), os campos mostram o valor atual e não regravam dados antigos. |
| 10 | Histórico dos registros montado a partir da auditoria, filtrado por escopo. | Uma fonte de verdade; eventos de registros de outros responsáveis não vazam pelo cliente compartilhado. |
| 11 | Detalhe fora do escopo mostra "não encontrado" (HTTP 200 por streaming). | Com `loading.tsx` o streaming já começou; nenhum dado do registro é enviado. |
| 12 | Módulos futuros aparecem como "Planejado", sem dados. | Exigência de não simular funcionalidades nem integrações. |
| 13 | IDs UUID v7 + número sequencial legível (`LD-000001`, `CL-…`, `OP-…`). | UUID ordenável no tempo para o sistema; código curto para pessoas. |
| 14 | Dinheiro em `numeric(14,2)`. | Nunca ponto flutuante para valores monetários. |
| 15 | Exclusão lógica (`deleted_at`) em leads, clientes e oportunidades; usuários só desativados. | Preserva auditoria e histórico. |
| 16 | Posição dos cartões do Kanban como número entre os vizinhos. | Mover um cartão não reescreve a coluna inteira. |

### 4.4 Problemas encontrados na verificação e como foram resolvidos

- **Vazamento no histórico:** um vendedor via eventos de oportunidades de outro vendedor no
  histórico de um cliente compartilhado. Corrigido filtrando o histórico pelo escopo do usuário
  (`src/features/crm/shared/timeline.ts`). Foi confirmado que o teste de integração falha sem a
  correção.
- **Valor "15.000" lido como 15:** `parseMoney` passou a tratar ponto como separador de milhar
  quando não há vírgula.
- **Acessibilidade:** botões de editar/excluir contato e o link "Nova" (oportunidade) ganharam
  rótulos específicos para leitores de tela.
- **Página "não encontrada" com status 200:** investigado; é o comportamento documentado do
  Next com `loading.tsx`, sem vazamento de dados. Registrado como decisão 11.
- Ajustes de infraestrutura de testes: `BigInt` em `JSON.stringify`, configuração do Vitest em
  ESM (`.mts`), seletores E2E ambíguos e permissões de teste que não existiam no catálogo.

### 4.5 O que deliberadamente não foi feito

- Fases 4 a 6 (aguardando confirmação para seguir).
- Nenhum dado fictício, nenhuma integração simulada, nenhum deploy.
- Autenticação em dois fatores e troca obrigatória de senha no primeiro acesso (pendentes).
- O arquivo de referência visual citado no escopo **não está no repositório**; o visual foi
  construído a partir da paleta e das medidas descritas, sem reproduzir o Crédito 360 nem
  outros produtos.

---

## 5. Stack e versões

| Camada | Tecnologia | Versão |
|---|---|---|
| Runtime | Node.js | ≥ 20.19 (testado com 22) |
| Framework | Next.js (App Router, Turbopack, `proxy.ts`) | 16.5.2 |
| UI | React / React DOM | 19.3.1 |
| Linguagem | TypeScript (modo estrito) | 5.9.3 |
| Estilo | Tailwind CSS (+ `@tailwindcss/turbopack`) | 4.3.3 |
| Componentes | Radix UI (`radix-ui`), `class-variance-authority`, `tailwind-merge`, `clsx` | 1.9.0 / 0.7.1 / 3.7.3 / 2.1.1 |
| Ícones | lucide-react | 1.93.0 |
| Fonte | Geist Sans e Geist Mono (`geist`) | 1.10.0 |
| Busca global | cmdk | 1.1.1 |
| Notificações na tela | sonner | 2.0.8 |
| Kanban | @dnd-kit/core, sortable, utilities | 6.3.1 / 10.0.0 / 3.2.2 |
| Formulários | react-hook-form + @hookform/resolvers | 7.93.0 / 7.0.21 |
| Validação | Zod | 4.6.7 |
| Banco | PostgreSQL | 16 (imagem `postgres:16-alpine`) |
| ORM | Prisma + @prisma/client + @prisma/adapter-pg + pg | 7.10.1 / 8.23.1 |
| Senhas | @node-rs/argon2 (Argon2id) | 2.2.2 |
| Lint | ESLint + eslint-config-next | 10.17.0 / 16.5.2 |
| Testes | Vitest / Playwright | 5.1.2 / 1.63.0 |
| Utilitários | tsx (seed), dotenv, server-only | 4.23.16 / 18.0.10 / 0.0.1 |

---

## 6. Estrutura do projeto

### 6.1 Pastas

```
LUZIA/
├── docker-compose.yml          # PostgreSQL 16 local (serviço "db")
├── docker/postgres/init/       # cria o banco luzia_test na 1ª subida do volume
├── prisma/
│   ├── schema.prisma           # esquema do banco
│   ├── migrations/             # 20261216194810_init
│   └── seed/                   # seed idempotente (permissões, funções, funil, admin)
├── prisma.config.ts            # configuração da CLI do Prisma 7
├── src/
│   ├── proxy.ts                # CSP com nonce, checagem otimista de sessão, CSRF da API
│   ├── app/
│   │   ├── (auth)/login/       # tela de login
│   │   ├── (dashboard)/        # área autenticada: layout + páginas dos módulos
│   │   │   ├── crm/            # leads, clientes, pipeline, oportunidades, atividades
│   │   │   ├── equipe/         # usuários, funções
│   │   │   ├── configuracoes/  # preferências, empresa, crm, auditoria
│   │   │   └── [...modulo]/    # página dos módulos "Planejado"
│   │   ├── api/health, api/search
│   │   ├── layout.tsx          # <html data-theme data-density>, fontes
│   │   └── globals.css         # tokens do design system
│   ├── core/                   # infraestrutura transversal
│   │   ├── auth/               # login, sessão, cookie, senha, política de senha
│   │   ├── permissions/        # catálogo + verificação (assertCan, escopo)
│   │   ├── audit/              # recordAudit, diferença de campos sem segredos
│   │   ├── errors/             # AppError, ActionResult, runAction
│   │   ├── security/           # AES-256-GCM, contexto da requisição (IP, user agent)
│   │   └── database/           # cliente Prisma
│   ├── features/               # domínio de cada módulo
│   │   ├── crm/{leads,clients,deals,activities,shared}
│   │   ├── team/, settings/, preferences/, dashboard/, notifications/, auth/
│   │   └── (cada um: schemas.ts, service.ts, queries.ts, actions.ts, components/)
│   ├── components/             # design system
│   │   ├── ui/                 # primitivos (button, input, dialog, table…)
│   │   ├── layout/             # shell: topbar, rail, painel, busca, menus
│   │   ├── feedback/, data/, forms/, brand/
│   ├── navigation/modules.ts   # menu: módulos, permissões e status
│   ├── lib/                    # utilitários puros (validação, CPF/CNPJ, formatação)
│   ├── config/env.ts           # leitura e validação das variáveis de ambiente
│   └── generated/prisma/       # cliente gerado (não versionado)
├── tests/{unit,integration,e2e,support}
└── docs/                       # este relatório e os documentos por tema
```

### 6.2 Camadas e fluxo de uma operação

```
Navegador ──► proxy.ts (CSP com nonce, checagem otimista de sessão, CSRF da API)
                 │
                 ▼
          Páginas (Server Components) ──► queries (leitura com permissão e escopo)
          Server Actions ("use server") ──► services (regras, transação, auditoria)
          Route Handlers (/api/*)                │
                                                 ▼
                                    Prisma Client ──► PostgreSQL
```

1. **Schema (Zod):** valida no navegador e, de forma autoritativa, no servidor; normaliza a
   saída (documento só com dígitos, vazio → `null`, datas no fuso de Brasília, dinheiro em
   número).
2. **Service:** recebe o `Actor`, verifica permissão (`assertCan`) e escopo, executa em
   `db.$transaction` e grava a auditoria na mesma transação.
3. **Action:** obtém o usuário (`requireUser`), chama o service via `runAction` (erros viram
   mensagens e erros por campo) e revalida as rotas.
4. **Página:** `authorizePage(permissão)`; sem permissão mostra "Acesso não permitido".

### 6.3 Rotas

| Rota | Tela |
|---|---|
| `/login` | Login |
| `/` | Visão geral (dashboard) |
| `/crm/leads`, `/crm/leads/novo`, `/crm/leads/[id]` | Leads |
| `/crm/clientes`, `/crm/clientes/novo`, `/crm/clientes/[id]` | Clientes |
| `/crm/pipeline` | Pipeline (Kanban) |
| `/crm/oportunidades`, `/crm/oportunidades/nova`, `/crm/oportunidades/[id]` | Oportunidades |
| `/crm/atividades`, `/crm/atividades/nova` | Atividades |
| `/equipe/usuarios`, `/novo`, `/[id]` | Usuários |
| `/equipe/funcoes`, `/nova`, `/[id]` | Funções e permissões |
| `/configuracoes/preferencias` | Tema, densidade, senha, sessões |
| `/configuracoes/empresa` | Perfil da empresa |
| `/configuracoes/crm` | Origens, segmentos, etapas do funil |
| `/configuracoes/auditoria` | Trilha de auditoria |
| `/agentes/…`, `/projetos/…`, `/suporte/…`, `/comercial/…`, `/financeiro/…`, `/relatorios/…` | Página "Planejado" |
| `GET /api/health` | Saúde da aplicação e do banco (pública) |
| `GET /api/search?q=` | Busca global (exige sessão) |

---

## 7. Banco de dados

Detalhes em [database.md](database.md).

**Convenções:** tabelas e colunas em `snake_case`; IDs UUID v7; `timestamptz`; dinheiro em
`numeric(14,2)`; exclusão lógica em registros comerciais; uma migration inicial
(`20261216194810_init`).

**Modelos:**

| Grupo | Modelos |
|---|---|
| Núcleo | `User`, `Department`, `Role`, `Permission`, `RolePermission`, `UserRole`, `Session`, `LoginAttempt`, `UserPreference`, `AuditLog`, `Notification`, `SystemSetting` |
| CRM | `LeadSource`, `Segment`, `Lead`, `Client`, `ClientContact`, `ClientAddress`, `Pipeline`, `PipelineStage`, `Deal`, `DealStageChange`, `Activity`, `Note` |
| Enums | `UserStatus`, `ThemePreference`, `DensityPreference`, `PersonType`, `LeadStatus`, `ClientStatus`, `StageKind`, `DealStatus`, `ActivityType`, `ActivityStatus` |

**Seed (`npm run db:seed`, idempotente):**

- catálogo de permissões e as 8 funções padrão;
- departamentos: Diretoria, Comercial, Financeiro, Operações, Suporte, Tecnologia;
- origens de lead e segmentos padrão (editáveis em Configurações › CRM);
- pipeline **"Funil comercial"** com 8 etapas: Novo lead · Primeiro contato · Qualificação ·
  Reunião / diagnóstico · Proposta enviada · Negociação · Fechado / ganho · Perdido;
- perfil da empresa apenas com o nome "LuzIA";
- o primeiro superadministrador a partir de `SEED_ADMIN_*`.

**Não cria** leads, clientes ou oportunidades de exemplo.

**Banco de testes:** `luzia_test`, limpo e semeado antes de cada execução; a preparação recusa
qualquer banco cujo nome não termine em `_test`.

---

## 8. Autenticação, permissões e segurança

Detalhes e limitações em [security.md](security.md). Nenhum sistema é invulnerável: estas
medidas reduzem riscos, não os eliminam.

### 8.1 Autenticação
- Argon2id (19 MiB, 2 iterações, paralelismo 1). Senha com mínimo de 10 caracteres, letras e
  números, sem senhas triviais.
- Mensagem genérica para e-mail inexistente ou senha errada, com custo equivalente.
- 5 falhas por e-mail em 15 minutos bloqueiam novas tentativas até o fim da janela; limite por
  IP (25) só com `TRUST_PROXY=true`.
- Sessão: token aleatório de 256 bits no cookie, banco guarda só o SHA-256; expiração absoluta
  (12 h) e por inatividade (120 min); revogação imediata.
- Cookie `HttpOnly`, `SameSite=Lax`; com HTTPS vira `Secure` com prefixo `__Host-`.

### 8.2 Catálogo de permissões (30)

| Área | Permissões |
|---|---|
| Dashboard | `dashboard:read` |
| Leads | `leads:read`, `leads:create`, `leads:update`, `leads:delete`, `leads:assign`, `leads:convert`, `leads:view_all` |
| Clientes | `clients:read`, `clients:create`, `clients:update`, `clients:delete` |
| Oportunidades | `deals:read`, `deals:create`, `deals:update`, `deals:delete`, `deals:view_all` |
| Atividades | `activities:read`, `activities:create`, `activities:update`, `activities:delete`, `activities:view_all` |
| Equipe | `users:read`, `users:manage`, `roles:read`, `roles:manage` |
| Configurações | `settings:read`, `settings:manage`, `crm_settings:manage`, `audit:read` |

### 8.3 Funções padrão

| Função | Resumo |
|---|---|
| Superadministrador | Acesso irrestrito, inclusive a permissões futuras. |
| Administrador | Todas as permissões atuais. |
| Gestor comercial | CRM completo, vê a equipe toda, atribui e exclui, configura o CRM. |
| Comercial | Opera leads, clientes, oportunidades e atividades **sob sua responsabilidade**. |
| Financeiro, Operacional, Suporte, Técnico | Por ora, dashboard e consulta de clientes (módulos dessas áreas são planejados). |

Sem as permissões `*:view_all`, o usuário só vê registros sob sua responsabilidade ou criados
por ele — em listas, detalhes, busca, dashboard, histórico e alterações. Fora do escopo, a
resposta é "não encontrado". Somente superadministradores concedem essa função, e o sistema
recusa ficar sem nenhum superadministrador ativo.

### 8.4 Proteções da aplicação
- CSRF: verificação de origem nativa das Server Actions + `Origin` obrigatório nas rotas de
  API com escrita.
- CSP com nonce por requisição e `strict-dynamic`; cabeçalhos `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`,
  `Cross-Origin-Opener-Policy`; `X-Powered-By` desligado.
- Redirecionamento pós-login só para caminhos internos.
- Auditoria com autor, data, IP (quando confiável), user agent e diferença de campos; chaves
  sensíveis (`password`, `token`, `secret`, `hash`, `apiKey`…) gravadas como `[REDACTED]`.
- AES-256-GCM pronto para segredos de integrações, formato `v1:iv:tag:dados` com **rotação**
  por versão de chave. Ainda não há segredos armazenados.
- LGPD: sessão com dados mínimos; tentativas de login e sessões antigas apagadas após 30 dias.

---

## 9. Módulos e funcionalidades

Status completo em [modules.md](modules.md).

| Módulo | Status | Destaques |
|---|---|---|
| Visão geral | Implementado | Leads em aberto e recebidos em 30 dias, pipeline em aberto, ganhos no mês, clientes ativos, taxa de conversão, atividades atrasadas, oportunidades por etapa, próximas atividades, leads recentes. Tudo calculado do banco e respeitando o escopo. |
| Leads | Implementado | CPF/CNPJ com dígitos verificadores, origem, segmento, responsável; status; converter em cliente (com oportunidade opcional); descartar com motivo; busca por código `LD-000001`. |
| Clientes | Implementado | PF/PJ com rótulos adaptados; contatos (principal, decisor) e endereços; visíveis para toda a empresa. |
| Pipeline | Implementado | Kanban com arrastar e soltar por mouse, toque e teclado; menu "Mover para"; motivo obrigatório para "Perdido"; probabilidade e valor ponderado. |
| Oportunidades | Implementado | Lista com filtros (status, etapa, responsável) e detalhe com histórico de etapas. |
| Atividades | Implementado | Ligação, reunião, e-mail, follow-up, retorno, tarefa; visões pendentes/atrasadas/hoje/concluídas/todas; concluir e reabrir. |
| Anotações e histórico | Implementado | Em leads, clientes e oportunidades, filtrados por escopo. |
| Equipe | Implementado | Usuários (criar, editar, ativar/desativar, redefinir senha, encerrar sessões) e funções (criar, editar permissões, excluir funções que não são padrão). |
| Configurações | Implementado | Preferências (tema, densidade, senha, sessões), empresa, CRM (origens, segmentos, etapas), auditoria. |
| Agentes IA | Planejado (Fase 4) | Catálogo, versões, vínculo com clientes, integrações com estado pendente/não conectado. |
| Projetos / Implantações | Planejado (Fase 4) | Acompanhamento da implantação dos agentes. |
| Suporte | Planejado (Fase 4) | Chamados com SLA. |
| Propostas e Contratos | Planejado (Fase 5) | Proposta em PDF, gestão de contratos. |
| Financeiro | Planejado (Fase 5) | Receitas, cobranças, despesas. |
| Relatórios | Planejado (Fase 6) | Relatórios gerenciais. |

---

## 10. Design

### 10.1 Origem
A paleta e as medidas vieram do pedido. O arquivo de referência visual citado não está no
repositório, e a instrução "não reproduza o Crédito 360" foi seguida: o layout foi desenhado a
partir dos tokens e das medidas, sem copiar outro produto.

### 10.2 Tokens de cor (`src/app/globals.css`)

Componentes **nunca** usam cores literais — só classes semânticas (`bg-panel`, `text-ink-2`,
`border-line`…). O tema escuro tem tokens próprios, com contraste de texto verificado (AA).

| Token | Claro (fornecido) | Escuro | Uso |
|---|---|---|---|
| `ground` | `#EDF0F4` | `#08121D` | Fundo da aplicação |
| `panel` | `#FFFFFF` | `#0F1C2B` | Cartões e painéis |
| `panel-2` | `#F6F8FA` | `#132335` | Superfície secundária |
| `line` | `#DDE3EA` | `#233A51` | Bordas |
| `line-soft` | `#EBEEF3` | `#1A2D41` | Divisórias suaves |
| `ink` | `#0E273F` | `#E8EEF5` | Texto principal |
| `ink-2` | `#4B5C71` | `#A8B6C7` | Texto secundário |
| `ink-3` | `#8593A6` | `#74859A` | Texto terciário, placeholders |
| `navy` | `#0E273F` | `#DBE5F0` | Botão primário, item ativo |
| `gold` | `#A27539` | `#D1A873` | Marca, destaques |
| `gold-mark` | `#C69C6D` | `#C69C6D` | Ponto do logo, detalhes |
| `gold-soft` | `#F7F0E6` | `#2A2217` | Fundos de aviso da marca |
| `success` | `#1B7F54` | `#4CC28D` | Status positivo |
| `warning` | `#8F6210` | `#E3B257` | Atenção |
| `danger` | `#B4382F` | `#EF7A6F` | Erro, exclusão |
| `info` | `#2A60C0` | `#7AA6EE` | Informação, anel de foco |

Cada cor de status tem uma variante `-soft` para fundos de selos (ex.: `success-soft`
`#E6F3EC` / `#0F2A1F`).

### 10.3 Densidade

| Token | Confortável | Compacta |
|---|---|---|
| `--control-h` (altura de campos e botões) | 2.25rem | 1.875rem |
| `--control-h-sm` | 1.875rem | 1.625rem |
| `--row-h` (linhas de tabela) | 2.75rem | 2.25rem |
| `--page-pad` | 1.5rem | 1rem |

### 10.4 Layout
- **Topbar (~46px):** logo LuzIA, recolher painel, voltar/avançar, busca global, botão
  "+ Novo", notificações, menu do usuário.
- **Rail de módulos (~58px):** um ícone por módulo; módulos planejados têm um ponto indicador.
- **Painel de navegação (~236px):** itens do módulo agrupados (ex.: CRM › Relacionamento,
  Vendas); recolhível com `Ctrl+B`, estado salvo por usuário.
- **Celular:** navegação em gaveta lateral com o menu completo e "Preferências de interface".

### 10.5 Tipografia e componentes
- **Geist Sans** para a interface; **Geist Mono** para códigos (`LD-000001`, `OP-000001`).
- Primitivos em `components/ui`: badge, button, card, confirm-dialog, dialog, dropdown-menu,
  form-field, input, native-select, popover, sheet, table, tooltip.
- Shell em `components/layout`: app-shell, module-rail, nav-panel, mobile-nav,
  command-palette, quick-actions-menu, notifications-menu, user-menu.
- Feedback: page-header, empty-state, error-state, access-denied, toaster (sonner).
- Dados: list-toolbar, pagination, detail-list.

### 10.6 Interação e acessibilidade
- Atalhos: `Ctrl+K` busca global · `Ctrl+B` recolhe/expande o painel · `/` foca a busca da
  página (ou abre a global) · `Esc` fecha diálogos e menus.
- Temas claro, escuro e sistema; preferência salva por usuário.
- `prefers-reduced-motion` respeitado; anéis de foco visíveis; rótulos para leitores de tela;
  Kanban operável por teclado com anúncios.
- Dashboard: cartões de indicadores e barras horizontais por etapa, com valores escritos ao
  lado (a cor nunca é a única informação).

---

## 11. Configurações completas

### 11.1 Variáveis de ambiente (`.env`, a partir de `.env.example`)

| Variável | Valor padrão | Para que serve |
|---|---|---|
| `DATABASE_URL` | `postgresql://luzia:luzia_dev_password@localhost:5432/luzia?schema=public` | Banco principal (compatível com o Docker Compose). |
| `TEST_DATABASE_URL` | `…/luzia_test?schema=public` | Banco dos testes (é apagado pelos testes). |
| `APP_URL` | `http://localhost:3000` | URL da aplicação; com HTTPS ativa cookie `Secure`. |
| `APP_ENCRYPTION_KEY` | vazio | 32 bytes em base64 para AES-256-GCM. Gere com `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. |
| `SESSION_MAX_AGE_HOURS` | `12` | Duração máxima da sessão. |
| `SESSION_IDLE_TIMEOUT_MINUTES` | `120` | Encerramento por inatividade. |
| `TRUST_PROXY` | `false` | `true` só atrás de proxy reverso confiável. |
| `SEED_ADMIN_NAME` | `Administrador LuzIA` | Nome do primeiro superadministrador. |
| `SEED_ADMIN_EMAIL` | `admin@luzia.local` | E-mail de login do primeiro superadministrador. |
| `SEED_ADMIN_PASSWORD` | vazio | Senha dele; vazio = senha forte gerada e mostrada **uma vez** no terminal. |

O `.env` nunca vai para o Git (`.gitignore` ignora `.env*`, exceto `.env.example`).

### 11.2 Scripts (`package.json`)

| Script | Comando | Uso |
|---|---|---|
| `dev` | `next dev` | Servidor de desenvolvimento (porta 3000). |
| `build` / `start` | `next build` / `next start` | Build e execução de produção local. |
| `lint` | `eslint` | Lint. |
| `typecheck` | `tsc --noEmit` | Checagem de tipos. |
| `check` | lint + typecheck + testes unitários | Verificação rápida. |
| `db:up` / `db:down` | `docker compose up -d db` / `docker compose down` | Sobe/derruba o PostgreSQL. |
| `db:generate` | `prisma generate` | Gera o cliente Prisma (roda também no `postinstall`). |
| `db:migrate` | `prisma migrate dev` | Cria/aplica migrations em desenvolvimento. |
| `db:deploy` | `prisma migrate deploy` | Aplica migrations existentes. |
| `db:seed` | `prisma db seed` | Seed idempotente. |
| `db:reset` | `prisma migrate reset` | **Apaga** o banco de desenvolvimento e recria. |
| `db:studio` | `prisma studio` | Navegador visual do banco. |
| `setup` | `db:deploy` + `db:seed` | Prepara o banco na primeira vez. |
| `test` / `test:unit` / `test:integration` | `vitest run` (por projeto) | Testes automatizados. |
| `test:e2e` | `playwright test` | Testes ponta a ponta. |

### 11.3 Docker Compose (`docker-compose.yml`)

```yaml
services:
  db:
    image: postgres:16-alpine
    container_name: luzia-postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: luzia
      POSTGRES_PASSWORD: luzia_dev_password
      POSTGRES_DB: luzia
    ports:
      - "127.0.0.1:5432:5432"     # só acessível do próprio computador
    volumes:
      - luzia_pgdata:/var/lib/postgresql/data
      - ./docker/postgres/init:/docker-entrypoint-initdb.d:ro   # cria luzia_test
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U luzia -d luzia"]
      interval: 5s
      timeout: 5s
      retries: 10
volumes:
  luzia_pgdata:
```

A senha `luzia_dev_password` é só para o banco local de desenvolvimento, exposto apenas em
`127.0.0.1`.

### 11.4 Next.js (`next.config.ts`)
- `poweredByHeader: false`, `reactStrictMode: true`.
- `logging.serverFunctions: false` — não registra argumentos de Server Functions (senhas).
- `serverExternalPackages: ["@node-rs/argon2"]` — módulo nativo carregado pelo Node.
- Turbopack processa CSS com `@tailwindcss/turbopack`.
- Cabeçalhos em todas as respostas: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`,
  `Cross-Origin-Opener-Policy: same-origin`.

### 11.5 Proxy e CSP (`src/proxy.ts`)
Sem acesso ao banco; roda antes de cada requisição.
- Rotas públicas: `/login` e `/api/health`; sem cookie de sessão, redireciona ao login.
- Métodos de escrita em `/api/*` exigem `Origin` igual ao host.
- CSP: `default-src 'self'` · `script-src 'self' 'nonce-…' 'strict-dynamic'` (+`'unsafe-eval'`
  só em desenvolvimento) · `style-src 'self' 'unsafe-inline'` · `img-src 'self' blob: data:` ·
  `font-src 'self' data:` · `connect-src 'self'` (+`ws:`/`wss:` em desenvolvimento) ·
  `object-src 'none'` · `base-uri 'self'` · `form-action 'self'` · `frame-ancestors 'none'` ·
  `upgrade-insecure-requests` com HTTPS.

### 11.6 TypeScript (`tsconfig.json`)
`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`,
`forceConsistentCasingInFileNames`, `allowJs: false`, `isolatedModules`, `target ES2022`,
`moduleResolution: bundler`, alias `@/*` → `./src/*`.

### 11.7 ESLint (`eslint.config.mjs`)
Regras do Next (core-web-vitals + typescript) e mais: `no-explicit-any` como erro; variáveis
não usadas como erro (exceto prefixo `_`); `consistent-type-imports` com `import { type … }`;
`no-console` como aviso (liberado em `prisma/` e `tests/`). Ignora `.next`, `src/generated` e
relatórios de teste.

### 11.8 Prisma (`prisma.config.ts`)
Esquema em `prisma/schema.prisma`, migrations em `prisma/migrations`, seed com
`tsx --conditions=react-server --tsconfig tsconfig.json prisma/seed/index.ts`, URL lida de
`DATABASE_URL`. Gerador `prisma-client` com saída em `src/generated/prisma` (não versionado) e
adapter `@prisma/adapter-pg`.

### 11.9 Testes
- **Vitest (`vitest.config.mts`):** projeto `unit` (`tests/unit/**`) e projeto `integration`
  (`tests/integration/**`, em série, com preparação do banco de teste); alias de
  `server-only` para um módulo vazio fora do Next.
- **Playwright (`playwright.config.ts`):** `tests/e2e`, 1 worker, Chromium, `pt-BR`,
  fuso `America/Sao_Paulo`, servidor `next start -p 3100` apontado para o banco de teste
  (`E2E_BUILD=1` compila antes).

---

## 12. Testes e qualidade

| Arquivo | O que cobre |
|---|---|
| `tests/unit/br-documents.test.ts` | CPF e CNPJ: dígitos verificadores, sequências repetidas, máscaras, tipo pelo número de dígitos. |
| `tests/unit/validation.test.ts` | Dinheiro no formato brasileiro (inclusive milhar como `15.000`), textos, e-mail, telefone com DDD, URL, documentos, datas (meia-noite UTC e fuso de Brasília), percentuais. |
| `tests/unit/security.test.ts` | Política de senha, Argon2id, AES-256-GCM (IV aleatório, adulteração, rotação de chave), mascaramento de segredos, tokens de sessão, `X-Forwarded-For` e user agent. |
| `tests/unit/access.test.ts` | RBAC por função padrão, superadministrador, escopo de propriedade, remoção de campos sensíveis e diferença de campos na auditoria. |
| `tests/unit/navigation.test.ts` | Redirecionamento só para caminhos internos, parâmetros de URL, formatação pt-BR de códigos, moeda e datas. |
| `tests/integration/auth.test.ts` (9) | Login com auditoria, mensagem genérica, bloqueio por tentativas, usuário inativo, expiração por inatividade e por duração, revogação no logout e na desativação, tokens inválidos. |
| `tests/integration/crm.test.ts` (14) | Leads e escopo entre vendedores, atribuição, conversão, pipeline (mover, ganhar, perder com motivo, reabrir, reordenar), cliente compartilhado sem vazamento no histórico, atividades e escopo. |
| `tests/e2e/crm-journey.spec.ts` (8) | Jornada no navegador: login inválido/válido → lead → conversão → pipeline (mover, perder com motivo) → oportunidade pelo cliente → atividade (concluir/reabrir) → logout. |

**Última execução:** `npm run lint` e `npm run typecheck` sem erros · `npm run build` OK ·
Vitest 77/77 (54 unitários + 23 integração) · Playwright 8/8 (executado duas vezes).

Para rodar:

```bash
npm run test:unit
```
```bash
npm run test:integration
```
```bash
npm run build && npm run test:e2e
```

---

## 13. Como rodar no seu computador (Windows)

**Instalar uma vez:** Git (git-scm.com), Node.js LTS (nodejs.org), Docker Desktop (aceite
ativar o WSL 2) e, se for usar o Claude localmente, o Claude Desktop (claude.ai/download).
Reinicie o computador depois.

**Opção A — com o Claude Desktop (aba Code, rodando no computador):** abra o Docker Desktop,
escolha a pasta Documentos e cole o texto da [§16](#16-texto-para-continuar-numa-sessão-local).
Autorize os comandos e o login no GitHub (o repositório é privado).

**Opção B — manualmente, no PowerShell, um comando por vez** (o Windows PowerShell não aceita
`&&`):

```bash
git clone -b claude/awesome-babbage-twc5hy https://github.com/admazulse-a11y/LUZIA.git
```
```bash
cd LUZIA
```
```bash
npm install
```
```bash
cp .env.example .env
```
Abra o `.env` (`notepad .env`) e preencha `SEED_ADMIN_PASSWORD` (mínimo 10 caracteres, letras
e números) e `APP_ENCRYPTION_KEY`. Depois, com o Docker Desktop aberto:
```bash
npm run db:up
```
```bash
npm run setup
```
```bash
npm run dev
```
Abra http://localhost:3000 e entre com `admin@luzia.local` e a senha que você definiu.

**Problemas comuns:**
- "Conexão recusada": o `npm run dev` não está rodando (ou a janela foi fechada).
- "Execução de scripts foi desabilitada": rode
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` uma vez.
- Erro de conexão no `setup`: o banco ainda estava iniciando; espere 10 s e repita.
- Docker reclamando do WSL: `wsl --update` e reinicie.

**Das próximas vezes:** abra o Docker Desktop, entre na pasta (`cd $HOME\Documents\LUZIA` ou
onde clonou), rode `npm run db:up` e `npm run dev`.

---

## 14. Ambiente desta sessão (nuvem)

- O desenvolvimento aconteceu numa sessão do Claude Code **na nuvem**, num container Linux
  temporário com o repositório clonado.
- **Sem Docker no container:** o PostgreSQL 16 foi instalado direto no container (role
  `luzia`, bancos `luzia` e `luzia_test`), com as mesmas URLs do `.env.example`.
- Verificações manuais usaram contas de teste criadas no banco do container (um Comercial para
  testar escopo). Esses registros existem só lá; o seu banco local começa limpo.
- **Preview:** o painel lateral do app não abre o `localhost` do container, então as telas
  foram mostradas numa galeria de capturas (23 imagens). A galeria ficou na pasta temporária da
  sessão, fora do repositório.
- **Limites encontrados:** o acesso ao seu computador Windows via Remote Control não está
  disponível a partir de uma sessão na nuvem para esta conta; a extensão do Claude para Chrome
  não está conectada a esta sessão. Por isso a execução local precisa de uma sessão aberta no
  seu computador.
- Um controle do ambiente da sessão exigia justificar a criação de cada arquivo novo antes de
  gravá-lo; isso não afeta o projeto.
- O servidor de desenvolvimento do container foi encerrado pelo limite de tempo.

---

## 15. Pendências e próximos passos

### Fase 4 — Agentes e Operação (aguardando confirmação)
- **Agentes IA:** catálogo de agentes, versões e vínculo com clientes; contratos (interfaces)
  de execução com adaptadores por fornecedor, conectados depois; estado **pendente / não
  conectado** até existir credencial real; credenciais criptografadas com `APP_ENCRYPTION_KEY`;
  conexão, troca e revogação auditadas. Os agentes já existentes da LuzIA serão registrados,
  não reescritos. Princípios em [integrations.md](integrations.md).
- **Projetos / Implantações:** acompanhamento da implantação dos agentes nos clientes.
- **Suporte:** chamados com SLA.

### Fase 5 — Comercial e Administrativo
Propostas em PDF, contratos, financeiro (receitas, cobranças, despesas).

### Fase 6 — Gestão
Relatórios gerenciais.

### Pendências transversais
- Autenticação em dois fatores e troca obrigatória de senha no primeiro acesso.
- Ferramenta de anonimização LGPD sob solicitação do titular.
- Uploads (quando existirem): fora da pasta pública, com permissão no download.
- HTTPS e revisão de segurança dedicada antes de qualquer exposição fora do localhost.
- Arquivo de referência visual: se existir, adicioná-lo ao repositório para comparação.

---

## 16. Texto para continuar numa sessão local

Cole no Claude Desktop (aba Code, rodando no seu computador):

> Projeto LuzIA (ERP + CRM), repositório privado https://github.com/admazulse-a11y/LUZIA,
> branch `claude/awesome-babbage-twc5hy`. As Fases 1 a 3 (fundação, visual, CRM) estão prontas
> e testadas. Leia o `README.md` e `docs/relatorio-do-projeto.md` antes de mudar qualquer coisa.
>
> Agora: clone o branch aqui e rode localmente neste Windows seguindo o README (comandos um por
> vez, sem `&&`). Depois de criar o `.env`, **pare e me avise**, porque eu mesmo vou colocar a
> senha do admin em `SEED_ADMIN_PASSWORD`. Em seguida suba o banco com Docker, rode
> `npm run setup` e deixe o `npm run dev` ativo em http://localhost:3000.
>
> Regras: só localhost, sem deploy; não usar dados fictícios como se fossem reais; não criar
> integrações de IA fictícias. Próxima etapa, só quando eu confirmar: Fase 4 (Agentes IA com
> contratos de integração, Projetos e Suporte).

---

## 17. Histórico de commits

| Commit | Branch | Descrição |
|---|---|---|
| `76be3b4` | `main` | first commit (README "# LUZIA") |
| `21070e8` | `claude/awesome-babbage-twc5hy` | Fundação: auth, RBAC, auditoria, design system e shell |
| `395f880` | idem | Equipe: usuários e funções com RBAC verificado no servidor |
| `dea63f2` | idem | Configurações: preferências, empresa, CRM/pipeline e auditoria |
| `e56202b` | idem | CRM: leads, clientes, pipeline Kanban, oportunidades e atividades |
| `c3cd065` | idem | Testes unitários, de integração e E2E |
| `b3d6043` | idem | Documentação: README, arquitetura, banco, segurança, módulos, integrações |

Nenhum pull request foi aberto; o branch de trabalho ainda não foi mesclado em `main`.
