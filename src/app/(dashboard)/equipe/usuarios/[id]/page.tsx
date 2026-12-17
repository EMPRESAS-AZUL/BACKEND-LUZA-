import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MonitorSmartphone } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { SUPERADMIN_ROLE_KEY } from "@/core/permissions/catalog";
import { UserAdminActions } from "@/features/team/components/user-admin-actions";
import { UserForm } from "@/features/team/components/user-form";
import { USER_STATUS, describeUserAgent } from "@/features/team/labels";
import { getUserDetail, listActiveSessions, listDepartmentOptions, listRoleOptions } from "@/features/team/queries";
import { formatPhone } from "@/lib/br-documents";
import { formatDateTime, formatRelative } from "@/lib/format";
import { isUuid } from "@/lib/search-params";

export const metadata: Metadata = { title: "Usuário" };

export default async function UserDetailPage({ params }: PageProps<"/equipe/usuarios/[id]">) {
  const auth = await authorizePage("users:read");
  if (!auth.allowed) return <AccessDenied permission="users:read" />;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [user, roles, departments] = await Promise.all([getUserDetail(auth.user, id), listRoleOptions(), listDepartmentOptions()]);
  if (!user) notFound();

  const targetIsSuperAdmin = user.roles.some(({ role }) => role.key === SUPERADMIN_ROLE_KEY);
  const canManage = can(auth.user, "users:manage") && (!targetIsSuperAdmin || auth.user.isSuperAdmin);
  const isSelf = auth.user.id === user.id;
  // Dados de acesso (horários, dispositivos e IPs) só para o próprio usuário ou para quem administra.
  const canSeeAccess = canManage || isSelf;
  const sessions = canSeeAccess ? await listActiveSessions(user.id) : [];

  return (
    <>
      <PageHeader
        title={user.name}
        description={[user.jobTitle, user.department?.name].filter(Boolean).join(" · ") || user.email}
        breadcrumbs={[{ label: "Equipe" }, { label: "Usuários", href: "/equipe/usuarios" }, { label: user.name }]}
        meta={
          <Badge tone={USER_STATUS[user.status].tone} dot>
            {USER_STATUS[user.status].label}
          </Badge>
        }
        actions={
          canManage ? (
            <UserAdminActions
              userId={user.id}
              userName={user.name}
              status={user.status}
              isSelf={isSelf}
              activeSessions={sessions.length}
            />
          ) : null
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Dados e funções</CardTitle>
              <CardDescription>
                {canManage ? "Alterações são registradas na auditoria." : "Somente leitura para o seu perfil."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {canManage ? (
              <UserForm
                mode="edit"
                userId={user.id}
                roles={roles}
                departments={departments}
                canGrantSuperAdmin={auth.user.isSuperAdmin}
                superAdminRoleId={roles.find((role) => role.key === SUPERADMIN_ROLE_KEY)?.id}
                defaults={{
                  name: user.name,
                  email: user.email,
                  jobTitle: user.jobTitle ?? "",
                  phone: formatPhone(user.phone),
                  departmentId: user.departmentId ?? "",
                  roleIds: user.roles.map(({ role }) => role.id),
                }}
              />
            ) : (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-3">E-mail</dt>
                  <dd className="text-ink">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-3">Funções</dt>
                  <dd className="text-ink">{user.roles.map(({ role }) => role.name).join(", ")}</dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        {canSeeAccess ? (
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Acesso</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-3">Último login</dt>
                    <dd className="text-ink">{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Nunca acessou"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-3">Senha alterada em</dt>
                    <dd className="text-ink">{formatDateTime(user.passwordChangedAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-3">Cadastrado em</dt>
                    <dd className="text-ink">{formatDateTime(user.createdAt)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Sessões ativas</CardTitle>
                  <CardDescription>Dispositivos conectados no momento.</CardDescription>
                </div>
              </CardHeader>
              {sessions.length === 0 ? (
                <EmptyState compact icon={MonitorSmartphone} title="Nenhuma sessão ativa" />
              ) : (
                <ul>
                  {sessions.map((session) => (
                    <li key={session.id} className="border-b border-line-soft px-5 py-2.5 last:border-b-0">
                      <p className="text-sm text-ink">{describeUserAgent(session.userAgent)}</p>
                      <p className="text-xs text-ink-3">
                        Ativa {formatRelative(session.lastSeenAt)} · expira {formatDateTime(session.expiresAt)}
                        {session.ipAddress ? ` · IP ${session.ipAddress}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}
