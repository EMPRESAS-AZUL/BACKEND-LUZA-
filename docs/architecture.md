# Arquitetura

## Visão geral

Este repositório é a **API da LuzaIA**, uma aplicação monolítica modular em **Next.js 16** (App
Router, somente Route Handlers) com TypeScript estrito e PostgreSQL via Prisma 7. As telas
ficam no repositório **FRONTEND-LUZA**, que chama esta API de servidor para servidor. Ambiente
atual: **apenas localhost**, sem deploy configurado.

```
Navegador ──► FRONTEND-LUZA (telas; cookie HttpOnly com o token)
                 │  Authorization: Bearer <token>
                 ▼
          proxy.ts (404 fora de /api, 401 sem Bearer, origem nas escritas, CSP restrita)
                 │
                 ▼
          Route Handlers /api/v1/* ──► queries (leitura com permissão e escopo)
                                   └─► services (regras, transação, auditoria)
                                                 │
                                                 ▼
                                    Prisma Client ──► PostgreSQL
```

## Estrutura de pastas

| Caminho | Responsabilidade |
|---|---|
| `src/app/route.ts` | Raiz: identifica a API (`/api/v1`, `/api/health`). |
| `src/app/api/health` | Verificação de saúde (aplicação e banco). Pública. |
| `src/app/api/v1` | API REST usada pelo FRONTEND-LUZA: autenticação, sessão (`me`), CRM, agentes, IA, suporte, WhatsApp, equipe, configurações, auditoria, primeiro acesso, busca. |
| `src/app/layout.tsx`, `not-found.tsx` | Mínimos exigidos pelo Next.js; não há telas. |
| `src/core` | Infraestrutura transversal: autenticação e sessões, permissões (catálogo + verificação), auditoria, erros, contrato da API (`core/api/route.ts`), segurança (criptografia, contexto da requisição), cliente do banco. |
| `src/features/<módulo>` | Domínio de cada módulo: `schemas.ts` (Zod), `service.ts` (escrita), `queries.ts` (leitura) e valores de enums (`values.ts`). |
| `src/lib` | Utilitários puros (validação, documentos BR, formatação, parâmetros de URL). |
| `prisma/` | Esquema, migrations e seed. |
| `tests/` | `unit/`, `integration/`, `e2e/` (jornada pela API) e `support/`. |

## Camadas e fluxo de uma requisição

1. **Proxy** (`src/proxy.ts`) — sem acesso ao banco: responde 404 fora de `/` e `/api/*`, 401
   sem `Authorization: Bearer` (exceto `/api/health` e `/api/v1/auth/login`) e 403 para
   escritas de navegador com outra origem.
2. **Route Handler** — `apiHandler` envolve a rota e converte erros no contrato
   `{ ok: false, error: { code, message, fieldErrors? } }`. `requireApiUser` /
   `requireApiPermission` validam a sessão no banco e a permissão.
3. **Schema (Zod)** — valida e normaliza a entrada (documentos só com dígitos, vazio → `null`,
   datas no fuso de Brasília, dinheiro em número).
4. **Service** — recebe um `Actor` explícito (id, permissões, contexto da requisição), verifica
   a permissão (`assertCan`) e o escopo de propriedade, executa tudo em `db.$transaction` e
   grava a auditoria (`recordAudit`) na mesma transação. Não depende do Next.js, o que permite
   testá-lo diretamente contra o banco.

Respostas de sucesso: `{ ok: true, data }`. Erros de domínio usam `AppError` com códigos
(`NOT_FOUND`, `FORBIDDEN`, `VALIDATION` → 422, `BUSINESS_RULE`, `RATE_LIMITED`…). Erros
inesperados são registrados no servidor e o cliente recebe uma mensagem genérica.

## Decisões registradas (ADR)

| # | Decisão | Motivo |
|---|---|---|
| 1 | Telas separadas no FRONTEND-LUZA; este repositório serve só a API. | Deploy e evolução independentes; o backend não renderiza HTML nem guarda cookie. |
| 2 | Sessão só por `Authorization: Bearer`. | O navegador não envia o cabeçalho sozinho, então a API não fica exposta a CSRF; o frontend guarda o token em cookie HttpOnly próprio. |
| 3 | CSP `default-src 'none'`. | A API não serve HTML, scripts nem estilos. |
| 4 | Limite de login por IP só com `TRUST_PROXY=true`. | Sem proxy confiável, `X-Forwarded-For` pode ser forjado; o limite por e-mail vale sempre. |
| 5 | Fuso fixo America/Sao_Paulo (UTC−03:00) para datas digitadas. | Operação no Brasil; sem horário de verão desde 2019. Colunas `date` ficam em UTC à meia-noite. |
| 6 | Sessão carrega o mínimo de dados do usuário. | LGPD: minimização; permissões são relidas do banco a cada requisição. |
| 7 | Kanban mostra ganho/perdido apenas dos últimos 30 dias. | Mantém as colunas finais legíveis; a lista de oportunidades mostra o histórico completo. |
| 8 | "Atrasada" é calculada na consulta. | Um único valor para todos os clientes da API. |
| 9 | Histórico dos registros montado a partir da auditoria, filtrado pelo escopo. | Uma única fonte de verdade; eventos de registros de outros responsáveis não vazam. |
| 10 | Registro fora do escopo responde 404. | Não revela que o registro existe. |

## Pendências conhecidas

- Autenticação em dois fatores não está implementada.
- Módulos planejados (projetos, propostas, contratos, financeiro, relatórios) — ver
  [modules.md](modules.md).
