# Segurança

Este documento descreve as medidas implementadas e as limitações conhecidas. Nenhum sistema é
invulnerável: estas medidas reduzem riscos, não os eliminam. Antes de qualquer exposição fora
do localhost, faça uma revisão de segurança dedicada e configure HTTPS.

## Autenticação

- **Senhas:** Argon2id (`@node-rs/argon2`) com parâmetros OWASP (19 MiB, 2 iterações,
  paralelismo 1), formato PHC com salt por senha. Política: mínimo de 10 caracteres, letras e
  números, bloqueio de senhas triviais (`src/core/auth/password-policy.ts`).
- **Mensagem genérica** para e-mail inexistente ou senha errada, e verificação de custo
  equivalente quando o usuário não existe (reduz enumeração por tempo de resposta).
- **Limite de tentativas:** 5 falhas por e-mail em 15 minutos bloqueiam novas tentativas
  (inclusive com a senha correta) até o fim da janela. O limite por IP (25) só é efetivo com
  `TRUST_PROXY=true` atrás de um proxy confiável; sem isso, o IP não é confiável e não é usado.
- **Sessões no banco:** token aleatório de 256 bits apenas no cookie; o banco guarda o
  SHA-256. Expiração absoluta (`SESSION_MAX_AGE_HOURS`) e por inatividade
  (`SESSION_IDLE_TIMEOUT_MINUTES`), verificadas a cada requisição. Logout, desativação do
  usuário e "encerrar sessões" revogam imediatamente.
- **Cookie:** `HttpOnly`, `SameSite=Lax`, `Path=/`; com `APP_URL` em HTTPS passa a ser
  `Secure` e usa o prefixo `__Host-`.
- O usuário pode trocar a própria senha e encerrar suas outras sessões em
  Configurações › Preferências. Administradores podem redefinir senhas e revogar sessões.

## Autorização

- **RBAC verificado no servidor** em cada página (`authorizePage`), Server Action
  (`assertCan` nos serviços) e rota de API. Ocultar botões é apenas conveniência.
- **Escopo de propriedade:** sem `leads:view_all` / `deals:view_all` /
  `activities:view_all`, o usuário só acessa registros sob sua responsabilidade ou criados por
  ele — nas listas, detalhes, busca global, dashboard, histórico e em toda alteração. Acesso a
  registro fora do escopo responde "não encontrado", sem revelar que ele existe.
- Superadministrador tem acesso implícito a todas as permissões. Somente superadministradores
  concedem essa função ou alteram outro superadministrador, e a plataforma recusa operações que
  a deixariam sem nenhum superadministrador ativo.

## Isolamento entre empresas

- Cada microempresa só enxerga e altera os próprios dados: `scopedDb(ator)` filtra todos os
  modelos de empresa (lista `TENANT_MODELS`) e grava sempre na empresa do usuário.
- Escritas aninhadas do Prisma (`create` dentro de `data`) não passam pelo filtro: filhos de
  modelos de empresa são criados em chamadas separadas.
- Telas da equipe Azul que leem várias empresas (Administração, fila de suporte) usam o cliente
  sem escopo **somente** atrás de permissões internas, que clientes nunca recebem.
- Notas internas de chamados são filtradas no servidor; senhas provisórias não são guardadas em
  texto e aparecem uma única vez.
- Testes: `tests/integration/multi-tenant.test.ts` cobre CRM, base de conhecimento, agentes, chat,
  créditos, suporte e WhatsApp entre duas empresas.

## Proteções da aplicação

- **CSRF:** Server Actions usam a verificação de origem nativa do Next.js; rotas de API com
  métodos de escrita exigem `Origin` igual ao host (`src/proxy.ts`). Cookie `SameSite=Lax`.
- **Content-Security-Policy** com nonce por requisição, `strict-dynamic`, `object-src 'none'`,
  `frame-ancestors 'none'`. `style-src` permite `'unsafe-inline'` porque componentes de
  posicionamento (popovers, tooltips) aplicam estilos inline.
- **Cabeçalhos:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`,
  `Permissions-Policy`, `Cross-Origin-Opener-Policy`; `X-Powered-By` desativado.
- **Validação:** todos os dados de entrada passam por esquemas Zod no servidor (os mesmos do
  formulário). Parâmetros de URL são lidos com validação de tipo, enum e UUID.
- **Redirecionamento após login** aceita apenas caminhos internos (sem open redirect).
- **Logs:** o registro de argumentos de Server Functions do Next.js está desativado
  (`next.config.ts`) para não escrever senhas no terminal.

## Auditoria

`audit_logs` registra login, logout, falhas, alterações de usuários, funções, configurações e
todos os registros do CRM, com autor, data, IP (quando confiável), user agent e diferença de
campos. Chaves com nomes sensíveis (`password`, `token`, `secret`, `hash`, `apiKey`…) são
substituídas por `[REDACTED]` antes de gravar. A consulta exige `audit:read`.

## Segredos e criptografia

- Nenhum segredo no código-fonte. Configuração via variáveis de ambiente (`.env`, nunca
  versionado — ver `.env.example`).
- `APP_ENCRYPTION_KEY` (32 bytes em base64) alimenta AES-256-GCM para segredos que venham a
  ser guardados no banco (credenciais de integrações). O formato `v1:iv:tag:dados` permite
  **rotação**: uma nova chave grava `v2`, e valores antigos continuam legíveis até serem
  recriptografados. **Ainda não há segredos armazenados** — o uso começa com as integrações da
  Fase 4.
- Senhas e tokens nunca são registrados em logs ou na auditoria.

## LGPD

- Coleta mínima: a sessão guarda apenas o necessário (usuário, expiração, IP e user agent).
- Tentativas de login e sessões antigas são apagadas após 30 dias.
- Exclusões de leads, clientes e oportunidades são lógicas (`deleted_at`) para preservar a
  trilha de auditoria; a anonimização definitiva sob solicitação do titular ainda não tem
  ferramenta própria e deve ser feita por um administrador do banco.

## Limitações conhecidas

- Sem HTTPS no ambiente local; o cookie `Secure` e o `upgrade-insecure-requests` só se aplicam
  com `APP_URL` em HTTPS.
- Sem autenticação em dois fatores e sem troca obrigatória de senha no primeiro acesso.
- O limite por IP depende de `TRUST_PROXY` e de um proxy confiável.
- Páginas de detalhe fora do escopo exibem "Página não encontrada" com status HTTP 200, porque a
  resposta já está em streaming (comportamento documentado do Next.js com `loading.tsx`); o
  conteúdo do registro não é enviado.
- Uploads de arquivos ainda não existem; quando forem implementados, ficarão fora da pasta
  pública, com verificação de permissão no download.
