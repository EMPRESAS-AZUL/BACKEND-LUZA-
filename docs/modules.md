# Módulos — escopo e status

Status atual de cada módulo da plataforma LuzIA. "Implementado" significa que o módulo tem
banco, regras no servidor, permissões, telas e testes. "Planejado" significa que o módulo
**ainda não existe**: o menu mostra o item com um indicador e a página explica o escopo, sem
exibir dados nem simular integrações.

| Módulo | Status | Fase |
|---|---|---|
| Visão geral (dashboard) | Implementado (indicadores do CRM) | 2–3 |
| CRM — Leads | Implementado | 3 |
| CRM — Clientes (PF/PJ, contatos, endereços) | Implementado | 3 |
| CRM — Pipeline (Kanban) e Oportunidades | Implementado | 3 |
| CRM — Atividades e anotações | Implementado | 3 |
| Equipe — Usuários | Implementado | 1 |
| Equipe — Funções e permissões (RBAC) | Implementado | 1 |
| Configurações — Preferências, Empresa, CRM, Auditoria | Implementado | 1–3 |
| Agentes IA — Catálogo e versões (espelho do cofre cerebro-obsidian) | Implementado | 4 |
| Agentes IA — Integrações (contratos e status real) | Implementado; só o cofre conectado | 4 |
| Agentes IA — Vínculo de agentes com clientes | Planejado | 4 |
| Projetos / Implantações | Planejado | 4 |
| Suporte (chamados, SLA) | Planejado | 4 |
| Comercial — Propostas (PDF) | Planejado | 5 |
| Comercial — Contratos | Planejado | 5 |
| Financeiro (receitas, cobranças) | Planejado | 5 |
| Relatórios | Planejado | 6 |

A lista de itens planejados e seu escopo previsto fica em `src/navigation/modules.ts`
(`status: "planned"`). Só esses caminhos respondem com a página de módulo planejado; qualquer
outro caminho desconhecido retorna "Página não encontrada".

## Visão geral (dashboard)

Mostra apenas números calculados a partir do banco: leads por status e recebidos nos últimos
30 dias, clientes ativos, oportunidades em andamento (quantidade e valor), ganhas no mês,
distribuição por etapa do pipeline padrão e as atividades pendentes do próprio usuário
(atrasadas, de hoje e próximas). Respeita permissões e escopo (um Comercial vê os próprios
números). Sem dados, exibe estados vazios — não há valores de exemplo.

## CRM

### Leads (`/crm/leads`)
- Cadastro com nome, empresa, CPF/CNPJ (dígitos verificadores conferidos), e-mail, telefone,
  WhatsApp, origem, segmento, interesse, responsável e observações.
- Status: Novo, Em contato, Qualificado, Não qualificado, Convertido, Descartado.
- Ações: editar, **converter em cliente** (novo ou existente, com oportunidade opcional),
  descartar (motivo obrigatório), atribuir responsável (`leads:assign`) e excluir (`leads:delete`).
- Lead convertido não pode ser editado; o cliente passa a ser o registro de referência.
- Busca por nome, empresa, e-mail, documento, telefone ou código (`LD-000001`).

### Clientes (`/crm/clientes`)
- Pessoa física ou jurídica, com rótulos adaptados (CPF/CNPJ, nome/razão social).
- Contatos (principal, decisor, cargo) e endereços (CEP, UF, tipo).
- **Visíveis para toda a empresa** (quem tem `clients:read`); as oportunidades e leads
  vinculados continuam sujeitos ao escopo de cada usuário.

### Pipeline (`/crm/pipeline`) e Oportunidades (`/crm/oportunidades`)
- Kanban com arrastar e soltar (mouse, toque e teclado), anúncios para leitores de tela e
  menu "Mover para" como alternativa ao arraste.
- Etapas configuráveis em Configurações › CRM, cada uma com tipo (em andamento, ganho,
  perdido) e probabilidade padrão. Mover para "perdido" exige motivo.
- Colunas de ganho/perda mostram apenas oportunidades fechadas nos últimos 30 dias; a lista de
  oportunidades mostra todas, com filtros por status, etapa e responsável.
- Cada movimento grava `deal_stage_changes` (histórico) e uma entrada de auditoria.

### Atividades (`/crm/atividades`)
- Ligação, reunião, e-mail, follow-up, retorno e tarefa, com data e hora (Brasília) e
  responsável. Visões: pendentes, atrasadas, hoje, concluídas e todas.
- Podem ser vinculadas a lead, cliente e/ou oportunidade e aparecem nos respectivos detalhes,
  junto das anotações.

### Histórico dos registros
O histórico exibido em leads, clientes e oportunidades é montado a partir da trilha de
auditoria (eventos do próprio registro e de itens vinculados). Eventos de leads, oportunidades
e atividades fora do escopo do usuário não são exibidos.

## Equipe e permissões

Funções padrão (criadas pelo seed; não podem ser excluídas; as permissões podem ser ajustadas,
exceto as do Superadministrador). Novas funções podem ser criadas em Equipe › Funções.

| Função | Resumo |
|---|---|
| Superadministrador | Acesso irrestrito, inclusive a permissões futuras. |
| Administrador | Todas as permissões atuais do catálogo. |
| Gestor comercial | CRM completo, vê registros de toda a equipe, atribui e exclui, configura o CRM. |
| Comercial | Opera leads, clientes, oportunidades e atividades **sob sua responsabilidade**. |
| Financeiro, Operacional, Suporte, Técnico | Por enquanto, apenas dashboard e consulta de clientes — os módulos dessas áreas são planejados. |

O catálogo de permissões está em `src/core/permissions/catalog.ts`. Toda verificação é feita
no servidor (páginas, Server Actions e rotas de API); a interface apenas oculta o que o
usuário não pode usar.

## Agentes IA (Fase 4)

- **Catálogo** (`/agentes`): as agentes do Grupo Azul lidas do cofre `cerebro-obsidian` (pasta
  `agentes/`). Fontes: `mapa-oficial-dos-agentes.md` (quem é quem, situação, "quem passa para
  quem"), `README.md` (empresa, ficha, número de regras) e o cabeçalho de cada ficha.
- **Ficha** (`/agentes/<slug>`): dados do cofre, assuntos encaminhados, origem (caminho e commit) e
  histórico de versões com a diferença de cada campo.
- **Sincronização:** botão "Sincronizar com o cofre" (permissão `agents:sync`) ou
  `npm run agents:import`. Só lê o cofre; é idempotente; agente que sai do cofre fica marcada como
  "fora do cofre", nunca é apagada.
- **Integrações** (`/agentes/integracoes`): contratos `AgentRegistrySource`, `AgentRuntimeSource` e
  `AgentRulesSource`, com status calculado no servidor. Hoje só o cofre está conectado; o Métricas
  aparece como "não conectado".
- **O que a LuzIA não faz:** não executa agentes, não altera regras, não fala com WhatsApp, Claude
  ou Métricas e não importa o texto das regras (ele cita clientes; LGPD).
- **Permissões:** `agents:read` (Gestor comercial, Operacional, Suporte, Técnico, administradores) e
  `agents:sync` (Técnico e administradores).

## Módulos planejados

Os módulos abaixo **não estão implementados**. Nada nas telas atuais simula seu funcionamento.

- **Agentes IA — vínculo com clientes (Fase 4):** ligar agentes a clientes do CRM. O catálogo,
  as versões e as integrações já existem (ver "Agentes IA" abaixo e [integrations.md](integrations.md)).
- **Projetos / Implantações (Fase 4):** acompanhamento da implantação dos agentes nos clientes.
- **Suporte (Fase 4):** chamados com SLA.
- **Propostas e Contratos (Fase 5):** geração de proposta em PDF e gestão de contratos.
- **Financeiro (Fase 5):** receitas, cobranças e despesas.
- **Relatórios (Fase 6):** relatórios gerenciais.
