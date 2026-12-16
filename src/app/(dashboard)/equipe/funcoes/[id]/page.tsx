import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { SUPERADMIN_ROLE_KEY } from "@/core/permissions/catalog";
import { RoleForm } from "@/features/team/components/role-form";
import { getRoleDetail } from "@/features/team/queries";
import { isUuid } from "@/lib/search-params";

export const metadata: Metadata = { title: "Função" };

export default async function RoleDetailPage({ params }: PageProps<"/equipe/funcoes/[id]">) {
  const auth = await authorizePage("roles:read");
  if (!auth.allowed) return <AccessDenied permission="roles:read" />;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const role = await getRoleDetail(id);
  if (!role) notFound();

  const isSuperAdminRole = role.key === SUPERADMIN_ROLE_KEY;
  const canManage = can(auth.user, "roles:manage") && !isSuperAdminRole;

  return (
    <>
      <PageHeader
        title={role.name}
        description={role.description ?? undefined}
        breadcrumbs={[{ label: "Equipe" }, { label: "Funções e permissões", href: "/equipe/funcoes" }, { label: role.name }]}
        meta={<Badge tone={role.isSystem ? "neutral" : "info"}>{role.isSystem ? "Padrão" : "Personalizada"}</Badge>}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Card>
          <CardContent>
            {isSuperAdminRole ? (
              <div className="flex items-start gap-3 rounded-md bg-gold-soft p-4 text-sm text-ink">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                <p>
                  Superadministradores têm acesso irrestrito a todas as permissões atuais e futuras. Esta função não pode ser
                  editada e só pode ser concedida por outro superadministrador.
                </p>
              </div>
            ) : (
              <RoleForm
                mode="edit"
                roleId={role.id}
                isSystem={role.isSystem}
                readOnly={!canManage}
                canDelete={canManage && !role.isSystem && role.users.length === 0}
                defaults={{
                  name: role.name,
                  description: role.description,
                  permissions: role.permissions.map(({ permission }) => permission.key),
                }}
              />
            )}
          </CardContent>
        </Card>
        <Card className="self-start">
          <CardHeader>
            <CardTitle>Usuários com esta função ({role.users.length})</CardTitle>
          </CardHeader>
          {role.users.length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-3">Nenhum usuário.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {role.users.map(({ user }) => (
                <li key={user.id} className="border-b border-line-soft last:border-b-0">
                  <Link href={`/equipe/usuarios/${user.id}`} className="flex items-center justify-between px-5 py-2 text-sm hover:bg-panel-2">
                    <span className="truncate text-ink">{user.name}</span>
                    {user.status !== "ACTIVE" ? <Badge>Inativo</Badge> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
