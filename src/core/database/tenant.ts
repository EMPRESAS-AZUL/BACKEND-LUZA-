import "server-only";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { getPrismaClient } from "./client";

/**
 * Isolamento entre empresas (multiempresa).
 *
 * `scopedDb(scope)` devolve um cliente Prisma que, para todo modelo com `organization_id`,
 * acrescenta `organizationId` ao filtro (`where`) de leituras, atualizações e exclusões,
 * e preenche `organizationId` nas criações. Assim um registro de outra empresa se comporta
 * como inexistente, mesmo quando o id é conhecido.
 *
 * Regras:
 * - Código de domínio de empresa (CRM, agentes, IA, créditos, suporte, WhatsApp, central) usa
 *   sempre `scopedDb(actor)`. Um teste impede `db` direto nessas pastas.
 * - Leituras entre empresas (equipe Azul) usam `db` explicitamente e exigem permissão
 *   de plataforma.
 * - Escritas aninhadas (`create` dentro de `data`) não são preenchidas: crie os
 *   registros filhos com chamadas próprias.
 */

export const TENANT_MODELS: ReadonlySet<Prisma.ModelName> = new Set<Prisma.ModelName>([
  "Lead",
  "Client",
  "ClientContact",
  "ClientAddress",
  "Pipeline",
  "PipelineStage",
  "Deal",
  "DealStageChange",
  "Activity",
  "Note",
  "LeadSource",
  "Segment",
  "OrganizationProfile",
  "KnowledgeEntry",
  "OrganizationAgent",
  "OrganizationAgentRevision",
  "AiConversation",
  "AiMessage",
  "CreditTransaction",
  "CreditOrder",
  "SupportTicket",
  "SupportMessage",
  "WhatsAppChannel",
  "AgentConversation",
  "AgentConversationMessage",
  "AgentEvent",
  "AgentRuntimeKey",
]);

export type TenantScope = { organizationId: string };

type Args = Record<string, unknown> & { where?: unknown; data?: unknown; create?: unknown };

function withOrganization(value: unknown, organizationId: string): Record<string, unknown> {
  return { ...((value as Record<string, unknown> | undefined) ?? {}), organizationId };
}

/** Aplica o escopo da empresa aos argumentos de uma operação (exportado para testes). */
export function applyTenantScope(operation: string, rawArgs: unknown, organizationId: string): Args {
  const args: Args = { ...((rawArgs as Args | undefined) ?? {}) };
  switch (operation) {
    case "create":
      args.data = withOrganization(args.data, organizationId);
      break;
    case "createMany":
    case "createManyAndReturn":
      args.data = Array.isArray(args.data)
        ? args.data.map((item) => withOrganization(item, organizationId))
        : withOrganization(args.data, organizationId);
      break;
    case "upsert":
      args.where = withOrganization(args.where, organizationId);
      args.create = withOrganization(args.create, organizationId);
      break;
    default:
      // findUnique/findFirst/findMany/count/aggregate/groupBy/update/updateMany/delete/deleteMany…
      args.where = withOrganization(args.where, organizationId);
  }
  return args;
}

export function scopedDb(scope: TenantScope): PrismaClient {
  if (!scope.organizationId) throw new Error("Escopo de empresa ausente.");
  const { organizationId } = scope;
  const extended = getPrismaClient().$extends({
    name: "tenant-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model as Prisma.ModelName)) return query(args);
          return query(applyTenantScope(operation, args, organizationId) as typeof args);
        },
      },
    },
  });
  // A extensão só altera argumentos: os tipos dos modelos são os mesmos do cliente base.
  return extended as unknown as PrismaClient;
}
