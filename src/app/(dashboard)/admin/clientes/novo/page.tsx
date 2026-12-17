import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { NewOrganizationForm } from "@/features/organizations/components/organization-forms";

export const metadata: Metadata = { title: "Nova empresa cliente" };

export default async function NewCustomerPage() {
  const auth = await authorizePage("platform_orgs:manage");
  if (!auth.allowed) return <AccessDenied permission="platform_orgs:manage" />;
  return (
    <>
      <PageHeader
        title="Nova empresa cliente"
        breadcrumbs={[{ label: "Administração" }, { label: "Empresas clientes", href: "/admin/clientes" }, { label: "Nova" }]}
        description="Cria a empresa com CRM próprio (origens, segmentos e funil padrão) e o acesso do gestor, que responde o quiz no primeiro login."
      />
      <Card className="max-w-3xl">
        <CardContent>
          <NewOrganizationForm />
        </CardContent>
      </Card>
    </>
  );
}
