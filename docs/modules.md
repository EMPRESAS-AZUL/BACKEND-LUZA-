# Módulos — escopo e status

A LuzIA é a plataforma da Azul Soluções Empresariais para **microempresas clientes**: cada empresa
recebe agentes de IA treinadas com a sua própria base de conhecimento, além de CRM, suporte e
WhatsApp. "Implementado" significa banco, regras no servidor, permissões, telas e testes.

## Multiempresa

- Toda informação de empresa (CRM, base de conhecimento, agentes contratadas, conversas da IA,
  créditos, chamados e WhatsApp) tem `organizationId`. Os serviços acessam o banco por
  `scopedDb(ator)` (`src/core/database/tenant.ts`), que acrescenta a empresa do usuário a toda
  leitura, alteração, exclusão e criação — e substitui qualquer empresa vinda de fora.
- A **empresa Azul** (`kind = PLATFORM`, slug `azul`) é a equipe interna. Os dados anteriores ao
  multiempresa pertencem a ela.
- Usuários de empresas clientes **nunca** recebem permissões internas, mesmo que uma função
  personalizada as conceda (`CUSTOMER_PERMISSION_KEYS`). Empresa suspensa não entra e tem as
  sessões encerradas.

## Barra lateral

| Cliente vê | Conteúdo |
|---|---|
| Início | Resumo da empresa (agentes, créditos, chamados, WhatsApp, base) e indicadores do CRM |
| CRM | Leads, clientes, pipeline, oportunidades e atividades — só da empresa |
| Central | Central de agentes: o que as agentes fazem e as conversas do WhatsApp, com controle humano |
| Agentes | Agentes contratadas: configuração atual, versões, ativar/pausar |
| Suporte | Chamados com prazos de SLA; abrir, responder, encerrar e reabrir |
| IA | Chat das agentes, base de conhecimento e créditos |
| WhatsApp | Status real do canal, pedido de conexão e agentes habilitadas |

A equipe Azul vê também **Administração**: empresas clientes, créditos e pacotes, catálogo de
agentes do cofre (`/admin/agentes`), integrações, usuários e funções internas e configurações.
Os módulos planejados antigos (projetos, propostas, contratos, financeiro, relatórios) saíram do
menu.

## Primeiro acesso (`/boas-vindas`)

1. A equipe cadastra a empresa e o gestor em Administração > Empresas clientes. A senha provisória
   aparece **uma vez** na tela (o envio por e-mail ainda não está configurado).
2. No primeiro login, o usuário troca a senha provisória (obrigatório, para qualquer usuário com
   `mustChangePassword`).
3. O gestor da empresa responde o quiz de 6 passos (empresa, oferta, atendimento, voz, objetivos,
   limites e consentimento). Cada passo é salvo no servidor.
4. Ao concluir — **uma única vez por empresa** — as respostas viram entradas da base de
   conhecimento e o ponto de partida das agentes contratadas (tom, tratamento, horário, FAQ…).
   Colaboradores esperam o gestor concluir.

## Aba IA

- **Chat** (`/ia`): o cliente escolhe a agente contratada e aplica edições estruturadas (tom,
  tratamento, emojis, saudação, horários, quem assume, assinatura, perguntas frequentes,
  restrições) — **básicas**, grátis até a cota mensal — ou instruções personalizadas —
  **avançadas**, sempre com créditos. Cada edição gera uma nova versão da agente, com histórico.
- **Sem provedor de IA conectado**, o chat não gera respostas: ele indica a edição certa por
  palavras-chave e diz isso claramente. O ponto de integração é `getAiProvider()` em
  `src/features/ai/provider.ts`; o contexto que será enviado (empresa, agente, base de
  conhecimento) já é montado por `buildAgentContext`.
- **Base de conhecimento** (`/ia/conhecimento`): entradas do quiz (editáveis/desativáveis) e manuais.
- **Créditos** (`/ia/creditos`): saldo, cota grátis, extrato e pedido de pacotes. Sem pagamento
  on-line, o pedido fica "aguardando pagamento" até a equipe confirmar em Administração > Créditos.
- Regra padrão (ajustável em Administração > Créditos): 10 edições básicas grátis por mês, depois
  1 crédito cada; avançada, 5 créditos. Cada empresa pode ter cota própria. **Valores provisórios.**

## Suporte e WhatsApp

- Chamados por empresa, com prazos de 1ª resposta e resolução por prioridade
  (`src/features/support/sla.ts`, horas corridas — **provisórios até o contrato definir**). A equipe
  atribui responsável, muda status/prioridade e escreve **notas internas**, que nunca saem do
  servidor para o cliente.
- WhatsApp: o cliente registra o número e pede a conexão, o que abre um chamado. Sem adaptador do
  provedor, o canal **nunca** aparece como conectado.

## Central de agentes (`/central`)

O cliente acompanha e controla o que as agentes fazem pela empresa.

- **Visão geral**: conversas em aberto, aguardando humano, com humano, novas em 24 h, respostas
  das agentes e leads criados; lista de agentes com conversas abertas e pausar/ativar; linha do
  tempo do que as agentes fizeram. A tela se atualiza sozinha enquanto está aberta.
- **Conversas** (`/central/conversas`): caixa de entrada com filtros (em aberto, aguardando
  humano, com humano, encerradas), busca por nome/telefone e filtro por agente.
- **Conversa** (`/central/conversas/[id]`): mensagens no estilo WhatsApp, resumo da agente, lead
  do CRM e linha do tempo. Ações: **Assumir** (a agente para de responder aquele contato),
  responder como a empresa, **Devolver à agente**, **Encerrar** e **Reabrir**.
- Regras impostas ao runtime: conversa assumida, aguardando humano ou encerrada e agente pausada
  ou fora do WhatsApp fazem `agentShouldReply` ser falso; resposta da agente numa conversa
  assumida é recusada. Mensagem humana fica "aguardando envio" até o runtime confirmar.
- Permissões: `agent_center:read` (acompanhar) e `agent_center:reply` (assumir, responder,
  devolver, encerrar). Gestor e colaborador da empresa cliente têm as duas.
- Sem runtime conectado e sem WhatsApp conectado, a central fica vazia e avisa — nada é simulado.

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

## Catálogo de agentes (equipe Azul)

- **Catálogo** (`/admin/agentes`): as agentes do Grupo Azul lidas do cofre `cerebro-obsidian` (pasta
  `agentes/`). Fontes: `mapa-oficial-dos-agentes.md` (quem é quem, situação, "quem passa para
  quem"), `README.md` (empresa, ficha, número de regras) e o cabeçalho de cada ficha.
- **Ficha** (`/admin/agentes/<slug>`): dados do cofre, assuntos encaminhados, origem (caminho e commit) e
  histórico de versões com a diferença de cada campo.
- **Sincronização:** botão "Sincronizar com o cofre" (permissão `agents:sync`) ou
  `npm run agents:import`. Só lê o cofre; é idempotente; agente que sai do cofre fica marcada como
  "fora do cofre", nunca é apagada.
- **Integrações** (`/admin/agentes/integracoes`): contratos `AgentRegistrySource`, `AgentRuntimeSource` e
  `AgentRulesSource`, com status calculado no servidor. Hoje só o cofre está conectado; o Métricas
  aparece como "não conectado".
- **O que a LuzIA não faz:** não executa agentes, não altera regras, não fala com WhatsApp, Claude
  ou Métricas e não importa o texto das regras (ele cita clientes; LGPD).
- **Permissões:** `agents:read` (Gestor comercial, Operacional, Suporte, Técnico, administradores) e
  `agents:sync` (Técnico e administradores).

## Fora do escopo atual

Projetos/implantações, propostas e contratos, financeiro e relatórios não fazem parte da
plataforma neste momento e não aparecem no menu.
