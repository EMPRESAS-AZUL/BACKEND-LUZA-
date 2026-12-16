import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { SUPERADMIN_ROLE_KEY } from "@/core/permissions/catalog";
import { UserForm } from "@/features/team/components/user-form";
import { listDepartmentOptions, listRoleOptions } from "@/features/team/queries";

export const metadata: Metadata = { title: "Novo usuário" };

export default async function NewUserPage() {
  const auth = await authorizePage("users:manage");
  if (!auth.allowed) return <AccessDenied permission="users:manage" />;
  const [roles, departments] = await Promise.all([listRoleOptions(), listDepartmentOptions()]);

  return (
    <>
      <PageHeader
        title="Novo usuário"
        description="Cadastre um colaborador e defina suas funções de acesso."
        breadcrumbs={[{ label: "Equipe" }, { label: "Usuários", href: "/equipe/usuarios" }, { label: "Novo" }]}
      />
      <Card className="max-w-3xl">
        <CardContent>
          <UserForm
            mode="create"
            roles={roles}
            departments={departments}
            canGrantSuperAdmin={auth.user.isSuperAdmin}
            superAdminRoleId={roles.find((role) => role.key === SUPERADMIN_ROLE_KEY)?.id}
          />
        </CardContent>
      </Card>
    </>
  );
}
