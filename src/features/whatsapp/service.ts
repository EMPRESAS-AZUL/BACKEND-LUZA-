import "server-only";
import { z } from "zod";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { slaDeadlines } from "@/features/support/sla";
import { onlyDigits } from "@/lib/br-documents";

/**
 * Canal de WhatsApp da empresa. Nenhum provedor (API oficial do WhatsApp Business ou
 * intermediário) está conectado: o cliente pode registrar o pedido de conexão, que vira
 * um chamado para a equipe Azul. O status CONNECTED só poderá ser gravado pelo adaptador
 * do provedor quando ele existir.
 */
export const WHATSAPP_PROVIDER_CONNECTED = false;

export const whatsappRequestSchema = z.object({
  phoneNumber: z
    .string()
    .transform((value) => onlyDigits(value))
    .pipe(z.string().regex(/^55\d{10,11}$/, "Informe o número com DDI e DDD, ex.: 55 11 99999-0000.")),
  displayName: z.string().trim().min(2, "Informe o nome exibido.").max(80),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function getWhatsAppChannel(scope: TenantScope) {
  const client = scopedDb(scope);
  const [channel, agents] = await Promise.all([
    client.whatsAppChannel.findFirst({
      select: {
        id: true,
        phoneNumber: true,
        displayName: true,
        status: true,
        provider: true,
        requestedAt: true,
        connectedAt: true,
        notes: true,
        requestedBy: { select: { name: true } },
      },
    }),
    client.organizationAgent.findMany({
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true, status: true, whatsappEnabled: true },
    }),
  ]);
  return { channel, agents, providerConnected: WHATSAPP_PROVIDER_CONNECTED };
}

export async function requestWhatsAppConnection(actor: Actor, input: unknown): Promise<{ ticketId: string }> {
  assertCan(actor, "whatsapp:manage");
  const data = whatsappRequestSchema.parse(input);
  return scopedDb(actor).$transaction(async (tx) => {
    const current = await tx.whatsAppChannel.findFirst({ select: { id: true, status: true } });
    if (current?.status === "SETUP_REQUESTED") throw errors.businessRule("Já existe um pedido de conexão em andamento.");
    if (current?.status === "CONNECTED") throw errors.businessRule("O WhatsApp já está conectado.");
    const now = new Date();
    const values = {
      phoneNumber: data.phoneNumber,
      displayName: data.displayName,
      notes: data.notes || null,
      status: "SETUP_REQUESTED" as const,
      requestedAt: now,
      requestedById: actor.id,
    };
    await tx.whatsAppChannel.upsert({
      where: { organizationId: actor.organizationId },
      create: { organizationId: actor.organizationId, ...values },
      update: values,
    });
    const ticket = await tx.supportTicket.create({
      data: {
        organizationId: actor.organizationId,
        requesterId: actor.id,
        subject: "Conectar WhatsApp",
        description:
          `Pedido de conexão do WhatsApp.\nNúmero: +${data.phoneNumber}\nNome exibido: ${data.displayName}` +
          (data.notes ? `\nObservações: ${data.notes}` : ""),
        category: "WHATSAPP",
        priority: "MEDIUM",
        ...slaDeadlines("MEDIUM", now),
      },
      select: { id: true, number: true },
    });
    await recordAudit(tx, actor, {
      action: "whatsapp.connection_requested",
      entityType: "whatsapp_channel",
      entityId: actor.organizationId,
      summary: "Pedido de conexão do WhatsApp registrado",
      metadata: { organizationId: actor.organizationId, ticketId: ticket.id },
    });
    return { ticketId: ticket.id };
  });
}

export async function cancelWhatsAppRequest(actor: Actor): Promise<void> {
  assertCan(actor, "whatsapp:manage");
  await scopedDb(actor).$transaction(async (tx) => {
    const current = await tx.whatsAppChannel.findFirst({ select: { id: true, status: true } });
    if (current?.status !== "SETUP_REQUESTED") throw errors.businessRule("Não há pedido de conexão em andamento.");
    await tx.whatsAppChannel.update({ where: { id: current.id }, data: { status: "NOT_CONNECTED" } });
    await recordAudit(tx, actor, {
      action: "whatsapp.connection_canceled",
      entityType: "whatsapp_channel",
      entityId: actor.organizationId,
      summary: "Pedido de conexão do WhatsApp cancelado",
      metadata: { organizationId: actor.organizationId },
    });
  });
}
