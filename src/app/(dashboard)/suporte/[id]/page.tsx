import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { setOwnTicketOpenAction } from "@/features/support/actions";
import { TicketReplyForm, TicketStaffControls } from "@/features/support/components/ticket-forms";
import { SLA_STATE, TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "@/features/support/labels";
import { getTicket, listSupportStaff } from "@/features/support/queries";
import { slaState } from "@/features/support/sla";
import { formatCode, formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Chamado" };

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-ink-3">{label}</p>
      <div className="text-sm text-ink">{children}</div>
    </div>
  );
}

export default async function TicketPage({ params }: PageProps<"/suporte/[id]">) {
  const auth = await authorizePage("support:read");
  if (!auth.allowed) return <AccessDenied permission="support:read" />;
  const { user } = auth;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const ticket = await getTicket(user, id);
  if (!ticket) notFound();
  const staffUsers = ticket.staff ? await listSupportStaff() : [];
  const now = new Date();
  const firstSla = slaState({ dueAt: ticket.firstResponseDueAt, doneAt: ticket.firstRespondedAt, startedAt: ticket.createdAt, now });
  const resolutionSla = slaState({ dueAt: ticket.resolutionDueAt, doneAt: ticket.resolvedAt, startedAt: ticket.createdAt, now });
  const own = !ticket.staff && can(user, "support:create");

  return (
    <>
      <PageHeader
        title={ticket.subject}
        breadcrumbs={[{ label: "Suporte", href: "/suporte" }, { label: formatCode("CH", ticket.number) }]}
        meta={<Badge tone={TICKET_STATUS[ticket.status].tone}>{TICKET_STATUS[ticket.status].label}</Badge>}
        actions={
          own && ticket.status !== "CLOSED" ? (
            ticket.status === "RESOLVED" ? (
              <ActionButton action={setOwnTicketOpenAction.bind(null, ticket.id, true)}>Reabrir</ActionButton>
            ) : (
              <ActionButton
                action={setOwnTicketOpenAction.bind(null, ticket.id, false)}
                confirm={{ title: "Encerrar chamado?", description: "Use quando o problema estiver resolvido.", confirmLabel: "Encerrar", tone: "primary" }}
              >
                Encerrar
              </ActionButton>
            )
          ) : null
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-3">
          <Card>
            <CardContent>
              <p className="text-xs text-ink-3">
                {ticket.requester.name} · {formatDateTime(ticket.createdAt)}
              </p>
              <p className="mt-2 text-sm whitespace-pre-line text-ink">{ticket.description}</p>
            </CardContent>
          </Card>
          {ticket.messages.map((message) => (
            <Card
              key={message.id}
              className={cn(message.internal && "border-warning/40 bg-warning-soft/40", message.fromTeam && !message.internal && "border-info/30")}
            >
              <CardContent>
                <p className="flex items-center gap-1.5 text-xs text-ink-3">
                  {message.internal ? <Lock className="size-3" aria-label="Nota interna" /> : null}
                  {message.author.name}
                  {message.fromTeam ? " · Equipe Azul" : ""} · {formatDateTime(message.createdAt)}
                  {message.internal ? " · nota interna" : ""}
                </p>
                <p className="mt-2 text-sm whitespace-pre-line text-ink">{message.body}</p>
              </CardContent>
            </Card>
          ))}
          {ticket.status !== "CLOSED" ? (
            <Card>
              <CardContent>
                <TicketReplyForm ticketId={ticket.id} staff={ticket.staff} />
              </CardContent>
            </Card>
          ) : (
            <p className="text-sm text-ink-3">Chamado encerrado. Se precisar, abra um novo chamado.</p>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <Card>
            <CardContent className="grid grid-cols-2 gap-3">
              {ticket.staff ? <Info label="Empresa">{ticket.organization.tradeName ?? ticket.organization.name}</Info> : null}
              <Info label="Categoria">{TICKET_CATEGORY[ticket.category]}</Info>
              <Info label="Prioridade">
                <Badge tone={TICKET_PRIORITY[ticket.priority].tone}>{TICKET_PRIORITY[ticket.priority].label}</Badge>
              </Info>
              <Info label="Responsável">{ticket.assignee?.name ?? "—"}</Info>
              {ticket.agent ? <Info label="Agente">{ticket.agent.displayName}</Info> : null}
              <Info label="1ª resposta até">
                <Badge tone={SLA_STATE[firstSla].tone}>{SLA_STATE[firstSla].label}</Badge>
                <p className="text-xs text-ink-3">{formatDateTime(ticket.firstResponseDueAt)}</p>
              </Info>
              <Info label="Resolução até">
                <Badge tone={SLA_STATE[resolutionSla].tone}>{SLA_STATE[resolutionSla].label}</Badge>
                <p className="text-xs text-ink-3">{formatDateTime(ticket.resolutionDueAt)}</p>
              </Info>
            </CardContent>
          </Card>
          {ticket.staff ? (
            <Card>
              <CardHeader>
                <CardTitle>Atendimento</CardTitle>
              </CardHeader>
              <CardContent>
                <TicketStaffControls
                  ticketId={ticket.id}
                  status={ticket.status}
                  priority={ticket.priority}
                  assigneeId={ticket.assigneeId}
                  staffUsers={staffUsers}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
