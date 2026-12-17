import type { Metadata } from "next";
import Link from "next/link";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { setAgentWhatsappAction } from "@/features/org-agents/actions";
import { ORG_AGENT_STATUS } from "@/features/org-agents/labels";
import { cancelWhatsAppRequestAction } from "@/features/whatsapp/actions";
import { WhatsAppRequestForm } from "@/features/whatsapp/components/whatsapp-request-form";
import { getWhatsAppChannel } from "@/features/whatsapp/service";
import type { WhatsAppStatus } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import { formatPhone as formatBrPhone } from "@/lib/br-documents";

export const metadata: Metadata = { title: "WhatsApp" };

const STATUS: Record<WhatsAppStatus, { label: string; tone: BadgeTone; description: string }> = {
  NOT_CONNECTED: { label: "Não conectado", tone: "neutral", description: "Nenhum número está ligado às agentes." },
  SETUP_REQUESTED: { label: "Conexão solicitada", tone: "warning", description: "A equipe Azul recebeu o pedido e vai orientar os próximos passos pelo Suporte." },
  CONNECTED: { label: "Conectado", tone: "success", description: "As agentes habilitadas atendem por este número." },
  DISCONNECTED: { label: "Desconectado", tone: "danger", description: "A conexão caiu. Abra um chamado para restabelecer." },
};

export default async function WhatsAppPage() {
  const auth = await authorizePage("whatsapp:read");
  if (!auth.allowed) return <AccessDenied permission="whatsapp:read" />;
  const { user } = auth;
  const { channel, agents, providerConnected } = await getWhatsAppChannel(user);
  const status = STATUS[channel?.status ?? "NOT_CONNECTED"];
  const canManage = can(user, "whatsapp:manage");
  const requestable = !channel || channel.status === "NOT_CONNECTED" || channel.status === "DISCONNECTED";

  return (
    <>
      <PageHeader
        title="WhatsApp"
        breadcrumbs={[{ label: "WhatsApp" }, { label: "Canal" }]}
        meta={<Badge tone={status.tone}>{status.label}</Badge>}
        description="Número da sua empresa em que as agentes vão atender os clientes."
      />
      <div className="flex max-w-4xl flex-col gap-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Status do canal</CardTitle>
              <CardDescription>{status.description}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {channel?.phoneNumber ? (
              <p>
                Número: <strong>{formatBrPhone(channel.phoneNumber)}</strong> · {channel.displayName}
              </p>
            ) : null}
            {channel?.requestedAt ? (
              <p className="text-ink-2">
                Pedido feito por {channel.requestedBy?.name ?? "—"} em {formatDateTime(channel.requestedAt)}.{" "}
                <Link href="/suporte" className="underline">
                  Acompanhar no Suporte
                </Link>
              </p>
            ) : null}
            {!providerConnected ? (
              <p className="rounded-surface border border-line bg-panel-2 p-3 text-xs text-ink-2">
                A integração com o provedor do WhatsApp ainda não foi ativada na plataforma. Por isso o status só muda para
                “Conectado” quando a conexão real existir — nenhuma mensagem é enviada ou recebida por enquanto.
              </p>
            ) : null}
            {canManage && channel?.status === "SETUP_REQUESTED" ? (
              <div>
                <ActionButton
                  action={cancelWhatsAppRequestAction}
                  confirm={{ title: "Cancelar o pedido de conexão?", description: "O chamado já aberto continua no Suporte.", confirmLabel: "Cancelar pedido" }}
                >
                  Cancelar pedido
                </ActionButton>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {canManage && requestable ? (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Pedir conexão</CardTitle>
                <CardDescription>Registra o pedido e abre um chamado para a equipe Azul configurar o número.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <WhatsAppRequestForm
                defaults={{ phoneNumber: channel?.phoneNumber ?? "", displayName: channel?.displayName ?? user.organization.tradeName ?? user.organization.name }}
              />
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Agentes no WhatsApp</CardTitle>
              <CardDescription>Escolha quais agentes vão atender pelo WhatsApp quando o canal estiver conectado.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {agents.length === 0 ? (
              <p className="p-4 text-sm text-ink-3">Nenhuma agente contratada.</p>
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Agente</TH>
                    <TH>Status</TH>
                    <TH>WhatsApp</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {agents.map((agent) => (
                    <TR key={agent.id}>
                      <TD className="font-medium">{agent.displayName}</TD>
                      <TD>
                        <Badge tone={ORG_AGENT_STATUS[agent.status].tone}>{ORG_AGENT_STATUS[agent.status].label}</Badge>
                      </TD>
                      <TD>{agent.whatsappEnabled ? <Badge tone="info">Habilitada</Badge> : <Badge>Desabilitada</Badge>}</TD>
                      <TD className="text-right">
                        {canManage ? (
                          <ActionButton variant="ghost" action={setAgentWhatsappAction.bind(null, agent.id, !agent.whatsappEnabled)}>
                            {agent.whatsappEnabled ? "Desabilitar" : "Habilitar"}
                          </ActionButton>
                        ) : null}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
