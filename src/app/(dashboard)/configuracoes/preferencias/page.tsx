import type { Metadata } from "next";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/core/auth/current-user";
import { PreferencesPanel } from "@/features/settings/components/preferences-panel";
import { RevokeOtherSessionsButton } from "@/features/settings/components/own-sessions";
import { PasswordForm } from "@/features/team/components/password-form";
import { describeUserAgent } from "@/features/team/labels";
import { listActiveSessions } from "@/features/team/queries";
import { formatDateTime, formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Preferências" };

export default async function PreferencesPage() {
  const user = await requireUser();
  const sessions = await listActiveSessions(user.id);

  return (
    <>
      <PageHeader
        title="Preferências"
        description="Ajustes pessoais da sua conta. Valem apenas para você."
        breadcrumbs={[{ label: "Configurações" }, { label: "Preferências" }]}
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Aparência</CardTitle>
              <CardDescription>Aplicada imediatamente e salva no seu perfil.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <PreferencesPanel theme={user.preferences.theme} density={user.preferences.density} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Alterar senha</CardTitle>
              <CardDescription>Ao alterar a senha, suas outras sessões são encerradas.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <PasswordForm mode="own" />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Sessões ativas</CardTitle>
              <CardDescription>Dispositivos conectados à sua conta.</CardDescription>
            </div>
            <RevokeOtherSessionsButton userId={user.id} otherSessions={sessions.filter((session) => session.id !== user.sessionId).length} />
          </CardHeader>
          <ul>
            {sessions.map((session) => (
              <li key={session.id} className="flex items-center gap-3 border-b border-line-soft px-5 py-2.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink">{describeUserAgent(session.userAgent)}</p>
                  <p className="text-xs text-ink-3">
                    Iniciada em {formatDateTime(session.createdAt)} · ativa {formatRelative(session.lastSeenAt)}
                    {session.ipAddress ? ` · IP ${session.ipAddress}` : ""}
                  </p>
                </div>
                {session.id === user.sessionId ? <Badge tone="success">Esta sessão</Badge> : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
