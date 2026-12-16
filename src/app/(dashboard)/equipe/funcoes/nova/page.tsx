import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { RoleForm } from "@/features/team/components/role-form";

export const metadata: Metadata = { title: "Nova função" };

export default async function NewRolePage() {
  const auth = await authorizePage("roles:manage");
  if (!auth.allowed) return <AccessDenied permission="roles:manage" />;
  return (
    <>
      <PageHeader
        title="Nova função"
        description="Defina um nome e marque as permissões concedidas."
        breadcrumbs={[{ label: "Equipe" }, { label: "Funções e permissões", href: "/equipe/funcoes" }, { label: "Nova" }]}
      />
      <Card>
        <CardContent>
          <RoleForm mode="create" />
        </CardContent>
      </Card>
    </>
  );
}
