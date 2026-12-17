import type { Metadata } from "next";
import { CheckCircle2, CircleDashed, PlugZap } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import type { IntegrationStatus } from "@/features/agents/integrations/contracts";
import { listIntegrationsWithStatus } from "@/features/agents/integrations/integration-status";

export const metadata: Metadata = { title: "Integrações" };

const STATUS: Record<IntegrationStatus, { label: string; tone: BadgeTone }> = {
  connected: { label: "Conectado", tone: "success" },
  not_configured: { label: "Não configurado", tone: "warning" },
  not_connected: { label: "Não conectado", tone: "neutral" },
};

export default async function AgentIntegrationsPage() {
  const auth = await authorizePage("agents:read");
  if (!auth.allowed) return <AccessDenied permission="agents:read" />;
  const integrations = await listIntegrationsWithStatus();

  return (
    <>
      <PageHeader
        title="Integrações"
        description="Pontos de conexão entre a LuzIA e os sistemas onde as agentes rodam. O status é calculado agora, a partir da configuração real deste computador: nada é simulado."
        breadcrumbs={[{ label: "Administração" }, { label: "Integrações" }]}
      />
      <div className="flex max-w-4xl flex-col gap-4">
        {integrations.map((integration) => {
          const status = STATUS[integration.status];
          const Icon = integration.status === "connected" ? CheckCircle2 : integration.status === "not_connected" ? CircleDashed : PlugZap;
          return (
            <Card key={integration.key}>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-panel-2 text-ink-3 ring-1 ring-line-soft">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-ink">{integration.label}</h2>
                      <p className="text-xs text-ink-3">
                        {integration.provider} · {integration.access} · contrato{" "}
                        <code className="font-mono">{integration.contract}</code>
                      </p>
                    </div>
                  </div>
                  <Badge tone={status.tone} dot>
                    {status.label}
                  </Badge>
                </div>
                <p className="text-sm text-ink-2">{integration.description}</p>
                <p className="text-sm text-ink-2">
                  <span className="text-ink">Situação:</span> {integration.statusDetail}
                </p>
                {integration.status !== "connected" ? (
                  <div className="rounded-md bg-panel-2 p-3 text-sm text-ink-2">
                    <p className="font-medium text-ink">O que falta para conectar</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      {integration.requirements.map((requirement) => (
                        <li key={requirement}>{requirement}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
