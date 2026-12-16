# Integrações

## Estado atual

**Nenhuma integração externa está conectada.** A plataforma não chama APIs de terceiros,
não envia e-mails, não se conecta a provedores de IA e não recebe webhooks. Não há
respostas simuladas: funcionalidades que dependem de integração ainda não existem e estão
marcadas como "Planejado" na interface (ver [modules.md](modules.md)).

| Integração | Status |
|---|---|
| Agentes de IA (execução, versões, canais) | Não conectado — módulo planejado (Fase 4) |
| Envio de e-mail / notificações externas | Não implementado (as notificações são internas, no sino da topbar) |
| Assinatura de contratos / geração de PDF | Não implementado (Fase 5) |
| Cobrança / meios de pagamento | Não implementado (Fase 5) |

## Princípios para a Fase 4 (agentes de IA)

Definidos pelo escopo do projeto e ainda **não implementados**:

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
