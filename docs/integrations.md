# Integrações

## Estado atual

**Nenhuma integração externa está conectada.** A plataforma não chama APIs de terceiros,
não envia e-mails, não se conecta a provedores de IA e não recebe webhooks. A única fonte
lida é local: o clone do cofre `cerebro-obsidian` (pasta `agentes/`), para o catálogo de agentes. Não há
respostas simuladas: funcionalidades que dependem de integração ainda não existem e estão
marcadas como "Planejado" na interface (ver [modules.md](modules.md)).

| Integração | Status |
|---|---|
| Catálogo de agentes (cofre cerebro-obsidian, pasta local) | Conectado quando `AGENTS_VAULT_PATH` aponta para o clone; somente leitura |
| Estado das agentes no Métricas (`agentes_whatsapp`, `agentes_mensagens`) | Não conectado: contrato `AgentRuntimeSource` sem adaptador |
| Regras das agentes no Métricas (`agentes_regras`, só contagem) | Não conectado: contrato `AgentRulesSource` sem adaptador |
| Execução das agentes (WhatsApp/UAZAPI, Claude) | Fora da LuzIA; nenhuma conexão prevista nesta fase |
| Provedor de IA (respostas do chat das agentes) | Não conectado: `getAiProvider()` retorna `null`; nada é simulado |
| WhatsApp da empresa cliente | Não conectado: o pedido de conexão abre um chamado; status nunca vira "Conectado" sem adaptador |
| Runtime das agentes → Central de agentes | API pronta (`/api/v1/agent-runtime/*`, chave por empresa); nenhum runtime grava nela ainda |
| Envio de e-mail (credenciais de primeiro acesso, notificações) | Não implementado: a senha provisória é exibida uma vez para a equipe entregar |
| Assinatura de contratos / geração de PDF | Não implementado (Fase 5) |
| Pagamento de créditos | Não conectado: pedidos ficam "aguardando pagamento" e a equipe confirma manualmente |

## Princípios da Fase 4 (agentes de IA)

Contratos em `src/features/agents/integrations/contracts.ts`; status calculado em
`integration-status.ts` (nunca fixo). Conectar o Métricas exige o "autorizo" do Allan, como
manda o cofre, e uma credencial de leitura guardada criptografada.

1. **O CRM não depende de fornecedor de IA.** O domínio guarda o catálogo de agentes, suas
   versões e o vínculo com clientes; a execução fica atrás de uma interface (contrato) com
   adaptadores por fornecedor, conectados depois.
2. **Sem integrações fictícias.** Enquanto um adaptador não existir com credenciais reais e
   autorização, o vínculo do agente mostra o estado "pendente" ou "não conectado" — nunca um
   resultado inventado.
3. **Não substituir estruturas de IA existentes.** Os agentes já existentes da LuzIA serão
   registrados e conectados, não reescritos.
4. **Credenciais nunca no código nem no navegador.** Chaves de integração serão guardadas no
   banco criptografadas com AES-256-GCM, usando `APP_ENCRYPTION_KEY` (ver
   [security.md](security.md#segredos-e-criptografia)). O utilitário já existe em
   `src/core/security/crypto.ts`, com prefixo de versão para rotação de chave; ainda não há
   nenhum segredo armazenado.
5. **Auditoria sem segredos.** Conexão, troca e revogação de credenciais serão auditadas; a
   remoção automática de campos sensíveis (`sanitizeForAudit`) já está ativa.

## API interna disponível

| Rota | Uso |
|---|---|
| `GET /api/health` | Saúde da aplicação e do banco (pública, sem detalhes internos). |
| `GET /api/search?q=` | Busca global (Ctrl+K) em leads, clientes e oportunidades, com permissões e escopo. Exige sessão. |

As demais operações são Server Actions do Next.js, chamadas pelas telas, com validação e
verificação de permissão no servidor.

## API do runtime das agentes (Central de agentes)

O serviço que de fato conversa no WhatsApp (o runtime das agentes) grava conversas e eventos na
LuzIA e busca as mensagens escritas por humanos. Autenticação: `Authorization: Bearer lzrt_…`,
uma chave por empresa gerada pela equipe Azul em Administração > Empresas clientes > empresa >
Runtime das agentes (aparece uma vez; o banco guarda só o SHA-256; gerar outra revoga a anterior).
A chave identifica a empresa: o runtime nunca informa `organizationId`.

| Rota | Corpo / resposta |
|---|---|
| `POST /api/v1/agent-runtime/messages` | `{ conversationId, agentId?, contact: { phone, name? }, message: { author: CONTACT\|AGENT\|SYSTEM, body, externalId?, sentAt? }, summary? }` → `{ conversationId, messageId, duplicate, status, handler, agentShouldReply }`. Cria a conversa no primeiro contato; `externalId` torna o envio idempotente; mensagem do contato reabre conversa encerrada. Resposta da agente em conversa assumida por humano ou com a agente pausada: 422. |
| `POST /api/v1/agent-runtime/events` | `{ type: HANDOFF_REQUESTED\|CONVERSATION_CLOSED\|LEAD_CREATED\|ACTIVITY_SCHEDULED\|ERROR\|NOTE, summary, conversationId?, agentId?, leadId?, metadata?, occurredAt? }`. `HANDOFF_REQUESTED` põe a conversa em "aguardando humano"; `LEAD_CREATED` com `leadId` liga o lead à conversa. |
| `GET /api/v1/agent-runtime/outbox` | Mensagens humanas pendentes (até 100): `{ id, conversationId, to, body, authorName, createdAt }`. |
| `POST /api/v1/agent-runtime/outbox/{id}/status` | `{ status: SENT\|DELIVERED\|READ\|FAILED, externalId? }`. |

O runtime deve responder ao contato só quando `agentShouldReply` for verdadeiro.
