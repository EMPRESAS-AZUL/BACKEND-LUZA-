# Arquitetura

## Visão geral

Aplicação monolítica modular em **Next.js 16 (App Router)**, React 19 e TypeScript estrito,
com PostgreSQL via Prisma 7. Interface com Tailwind CSS 4, componentes no estilo shadcn/ui
(Radix) e ícones Lucide. Ambiente atual: **apenas localhost** — não há deploy configurado.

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

## Estrutura de pastas

| Caminho | Responsabilidade |
|---|---|
| `src/app/(auth)` | Login. |
| `src/app/(dashboard)` | Área autenticada: layout (topbar, rail de módulos, painel de navegação), páginas de cada módulo e a página de módulos planejados (`[...modulo]`). |
| `src/app/api` | `health` e `search` (busca global). |
| `src/core` | Infraestrutura transversal: autenticação e sessões, permissões (catálogo + verificação), auditoria, erros, segurança (criptografia, contexto da requisição), cliente do banco. |
| `src/features/<módulo>` | Domínio de cada módulo: `schemas.ts` (Zod), `service.ts` (escrita), `queries.ts` (leitura), `actions.ts` (Server Actions) e `components/`. |
| `src/components` | Design system: `ui/` (primitivos), `layout/`, `forms/`, `data/`, `feedback/`, `brand/`. |
| `src/navigation/modules.ts` | Fonte única dos módulos do menu, com permissão e status (`available`/`planned`). |
| `src/lib` | Utilitários puros e isomórficos (validação, documentos BR, formatação, parâmetros de URL). |
| `prisma/` | Esquema, migrations e seed. |
| `tests/` | `unit/`, `integration/`, `e2e/` e `support/`. |

## Camadas e fluxo de uma operação

1. **Schema (Zod)** — o mesmo esquema valida o formulário no navegador e, de forma
   autoritativa, no servidor. Normaliza a saída (documentos só com dígitos, vazio → `null`,
   datas no fuso de Brasília, dinheiro em número).
2. **Service** — recebe um `Actor` explícito (id, permissões, contexto da requisição), verifica
   a permissão (`assertCan`) e o escopo de propriedade, executa tudo em `db.$transaction` e
   grava a auditoria (`recordAudit`) na mesma transação. Não depende do Next.js, o que permite
   testá-lo diretamente contra o banco.
3. **Action** — `"use server"`: obtém o usuário (`requireUser`), chama o service via
   `runAction` (converte erros em `ActionResult` com mensagens e erros por campo) e revalida as
   rotas afetadas.
4. **Página** — `authorizePage(permissão)`; sem permissão, renderiza "Acesso não permitido".
   Lê dados por `queries.ts`, sempre com o escopo do usuário.

Erros de domínio usam `AppError` com códigos (`NOT_FOUND`, `FORBIDDEN`, `VALIDATION`,
`BUSINESS_RULE`, `RATE_LIMITED`…). Erros inesperados são registrados no servidor e o usuário
recebe uma mensagem genérica.

## Interface

- Layout: topbar (~46px), rail de módulos (~58px) e painel de navegação (~236px) recolhível;
  navegação em gaveta no celular.
- Temas claro, escuro e do sistema; densidade confortável/compacta; preferências salvas por
  usuário.
- Atalhos: `Ctrl+K` (busca global), `Ctrl+B` (recolher/expandir o painel), `/` (foca a busca
  da página ou abre a busca global), `Esc` (fecha diálogos e menus e sai do campo de busca).
- Respeita `prefers-reduced-motion`.
- A paleta segue os tokens fornecidos (ground, panel, line, ink, navy, gold e cores de
  status), definidos como variáveis CSS para os dois temas.

## Decisões registradas (ADR)

| # | Decisão | Motivo |
|---|---|---|
| 1 | `cacheComponents` desligado. | Todas as telas dependem do usuário e de permissões; renderização dinâmica evita servir dados de um usuário a outro por cache. |
| 2 | CSP com nonce e `style-src 'unsafe-inline'`. | Scripts só com nonce; estilos inline são necessários aos componentes de posicionamento (Radix). |
| 3 | Limite de login por IP só com `TRUST_PROXY=true`. | Sem proxy confiável, `X-Forwarded-For` pode ser forjado; o limite por e-mail vale sempre. |
| 4 | Fuso fixo America/Sao_Paulo (UTC−03:00) para datas digitadas. | Operação no Brasil; sem horário de verão desde 2019. Colunas `date` ficam em UTC à meia-noite. |
| 5 | Registro de argumentos de Server Functions desativado. | O Next.js registraria senhas enviadas por formulários no terminal. |
| 6 | Sessão carrega o mínimo de dados do usuário. | LGPD: minimização; permissões são relidas do banco a cada requisição. |
| 7 | Kanban mostra ganho/perdido apenas dos últimos 30 dias. | Mantém as colunas finais legíveis; a lista de oportunidades mostra o histórico completo. |
| 8 | "Atrasada" é calculada na consulta, não na renderização. | Evita valores divergentes entre servidor e cliente e respeita a pureza dos componentes. |
| 9 | Formulários de edição remontam quando `updatedAt` muda (`key`). | Após uma alteração feita fora do formulário (ex.: troca de etapa), os campos refletem o valor atual do servidor e não regravam dados antigos. |
| 10 | Histórico dos registros montado a partir da auditoria, filtrado pelo escopo. | Uma única fonte de verdade; eventos de registros de outros responsáveis não vazam pelo cliente compartilhado. |
| 11 | Detalhe fora do escopo responde com a página "não encontrado" (HTTP 200 por streaming). | O `loading.tsx` inicia o streaming; o status 404 exigiria checar no proxy, que não acessa o banco. Nenhum dado do registro é enviado. |
| 12 | Módulos futuros aparecem como "Planejado", sem dados. | Requisito de não simular funcionalidades nem integrações. |

## Pendências conhecidas

- O arquivo de referência visual mencionado no escopo não está no repositório; o visual foi
  construído a partir da paleta e das medidas descritas, sem reproduzir outros produtos.
- Troca obrigatória de senha no primeiro acesso e autenticação em dois fatores não estão
  implementadas.
- Fases 4 a 6 (agentes, projetos, suporte, propostas, contratos, financeiro, relatórios) estão
  planejadas — ver [modules.md](modules.md).
