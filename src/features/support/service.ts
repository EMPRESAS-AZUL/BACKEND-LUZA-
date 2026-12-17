import "server-only";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan, can } from "@/core/permissions/access";
import { notify } from "@/features/notifications/service";
import { PLATFORM_ORGANIZATION_ID } from "@/features/organizations/constants";
import { formatCode } from "@/lib/format";
import { ticketCreateSchema, ticketReplySchema, ticketUpdateSchema } from "./schemas";
import { slaDeadlines } from "./sla";

/** Abre um chamado da própria empresa. */
export async function createTicket(actor: Actor, input: unknown): Promise<{ id: string; number: number }> {
  assertCan(actor, "support:create");
  const data = ticketCreateSchema.parse(input);
  const client = scopedDb(actor);
  return client.$transaction(async (tx) => {
    if (data.agentId && !(await tx.organizationAgent.count({ where: { id: data.agentId } }))) {
      throw errors.validation({ agentId: ["Agente inválida."] });
    }
    const now = new Date();
    const ticket = await tx.supportTicket.create({
      data: {
        organizationId: actor.organizationId,
        requesterId: actor.id,
        agentId: data.agentId,
        subject: data.subject,
        description: data.description,
        category: data.category,
        priority: data.priority,
        ...slaDeadlines(data.priority, now),
      },
      select: { id: true, number: true },
    });
    await recordAudit(tx, actor, {
      action: "ticket.created",
      entityType: "support_ticket",
      entityId: ticket.id,
      summary: `Chamado ${formatCode("CH", ticket.number)}: ${data.subject}`,
      metadata: { organizationId: actor.organizationId, priority: data.priority, category: data.category },
    });
    return ticket;
  });
}

/** Carrega o chamado respeitando o escopo: equipe Azul vê todos; cliente, só os da empresa. */
async function loadTicketFor(actor: Actor, ticketId: string) {
  const client = can(actor, "support:manage") ? db : scopedDb(actor);
  const ticket = await client.supportTicket.findFirst({ where: { id: ticketId } });
  if (!ticket) throw errors.notFound("Chamado");
  return ticket;
}

export async function replyToTicket(actor: Actor, ticketId: string, input: unknown): Promise<void> {
  const data = ticketReplySchema.parse(input);
  const staff = can(actor, "support:manage");
  if (!staff) assertCan(actor, "support:create");
  if (data.internal && !staff) throw errors.forbidden("Somente a equipe Azul registra notas internas.");
  const ticket = await loadTicketFor(actor, ticketId);
  if (ticket.status === "CLOSED") throw errors.businessRule("Chamado encerrado. Abra um novo chamado.");

  await db.$transaction(async (tx) => {
    const now = new Date();
    await tx.supportMessage.create({
      data: { organizationId: ticket.organizationId, ticketId, authorId: actor.id, body: data.body, internal: data.internal },
    });
    if (!data.internal) {
      const fromCustomer = ticket.organizationId === actor.organizationId && actor.organizationId !== PLATFORM_ORGANIZATION_ID;
      await tx.supportTicket.update({
        where: { id: ticketId },
        data: fromCustomer
          ? { status: ticket.status === "WAITING_CUSTOMER" || ticket.status === "RESOLVED" ? "OPEN" : ticket.status }
          : {
              firstRespondedAt: ticket.firstRespondedAt ?? now,
              status: ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status,
            },
      });
      const recipient = fromCustomer ? ticket.assigneeId : ticket.requesterId;
      if (recipient && recipient !== actor.id) {
        await notify(tx, {
          userId: recipient,
          type: "ticket.reply",
          title: `Nova resposta no chamado ${formatCode("CH", ticket.number)}`,
          body: ticket.subject,
          link: `/suporte/${ticket.id}`,
        });
      }
    }
    await recordAudit(tx, actor, {
      action: data.internal ? "ticket.internal_note" : "ticket.replied",
      entityType: "support_ticket",
      entityId: ticketId,
      summary: `${data.internal ? "Nota interna" : "Resposta"} no chamado ${formatCode("CH", ticket.number)}`,
      metadata: { organizationId: ticket.organizationId },
    });
  });
}

/** Equipe Azul: status, prioridade e responsável (somente pessoas da equipe interna). */
export async function updateTicket(actor: Actor, ticketId: string, input: unknown): Promise<void> {
  assertCan(actor, "support:manage");
  const data = ticketUpdateSchema.parse(input);
  await db.$transaction(async (tx) => {
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw errors.notFound("Chamado");
    if (data.assigneeId) {
      const staff = await tx.user.count({
        where: { id: data.assigneeId, organizationId: PLATFORM_ORGANIZATION_ID, status: "ACTIVE", deletedAt: null },
      });
      if (!staff) throw errors.validation({ assigneeId: ["Responsável inválido."] });
    }
    const now = new Date();
    const priorityChanged = data.priority !== ticket.priority;
    await tx.supportTicket.update({
      where: { id: ticketId },
      data: {
        status: data.status,
        priority: data.priority,
        assigneeId: data.assigneeId,
        ...(priorityChanged ? { ...slaDeadlines(data.priority, ticket.createdAt) } : {}),
        resolvedAt: data.status === "RESOLVED" ? (ticket.resolvedAt ?? now) : data.status === "CLOSED" ? ticket.resolvedAt ?? now : null,
        closedAt: data.status === "CLOSED" ? (ticket.closedAt ?? now) : null,
      },
    });
    if (data.assigneeId && data.assigneeId !== ticket.assigneeId && data.assigneeId !== actor.id) {
      await notify(tx, {
        userId: data.assigneeId,
        type: "ticket.assigned",
        title: `Chamado ${formatCode("CH", ticket.number)} atribuído a você`,
        body: ticket.subject,
        link: `/suporte/${ticket.id}`,
      });
    }
    if (data.status !== ticket.status && ticket.requesterId !== actor.id) {
      await notify(tx, {
        userId: ticket.requesterId,
        type: "ticket.status",
        title: `Chamado ${formatCode("CH", ticket.number)}: status atualizado`,
        body: ticket.subject,
        link: `/suporte/${ticket.id}`,
      });
    }
    await recordAudit(tx, actor, {
      action: "ticket.updated",
      entityType: "support_ticket",
      entityId: ticketId,
      summary: `Chamado ${formatCode("CH", ticket.number)} atualizado`,
      changes: {
        ...(data.status !== ticket.status ? { status: { from: ticket.status, to: data.status } } : {}),
        ...(priorityChanged ? { priority: { from: ticket.priority, to: data.priority } } : {}),
        ...(data.assigneeId !== ticket.assigneeId ? { assigneeId: { from: ticket.assigneeId, to: data.assigneeId } } : {}),
      },
      metadata: { organizationId: ticket.organizationId },
    });
  });
}

/** Cliente encerra (ou reabre) o próprio chamado. */
export async function setOwnTicketOpen(actor: Actor, ticketId: string, open: boolean): Promise<void> {
  assertCan(actor, "support:create");
  await scopedDb(actor).$transaction(async (tx) => {
    const ticket = await tx.supportTicket.findFirst({ where: { id: ticketId } });
    if (!ticket) throw errors.notFound("Chamado");
    if (open && ticket.status !== "RESOLVED") throw errors.businessRule("Só é possível reabrir chamados resolvidos.");
    if (!open && ticket.status === "CLOSED") return;
    const now = new Date();
    await tx.supportTicket.update({
      where: { id: ticketId },
      data: open ? { status: "OPEN", resolvedAt: null } : { status: "CLOSED", closedAt: now, resolvedAt: ticket.resolvedAt ?? now },
    });
    await recordAudit(tx, actor, {
      action: open ? "ticket.reopened" : "ticket.closed",
      entityType: "support_ticket",
      entityId: ticketId,
      summary: `Chamado ${formatCode("CH", ticket.number)} ${open ? "reaberto" : "encerrado"} pelo cliente`,
      metadata: { organizationId: actor.organizationId },
    });
  });
}
