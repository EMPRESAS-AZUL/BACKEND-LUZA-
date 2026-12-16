import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { CompanyForm } from "@/features/settings/components/company-form";
import { getCompanyProfile } from "@/features/settings/queries";
import { formatDocument, formatPhone } from "@/lib/br-documents";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Empresa" };

export default async function CompanySettingsPage() {
  const auth = await authorizePage("settings:read");
  if (!auth.allowed) return <AccessDenied permission="settings:read" />;
  const { profile, updatedAt, updatedBy } = await getCompanyProfile();

  return (
    <>
      <PageHeader
        title="Empresa"
        description="Dados institucionais usados em propostas, contratos e documentos gerados pela plataforma."
        breadcrumbs={[{ label: "Configurações" }, { label: "Empresa" }]}
      />
      <Card className="max-w-4xl">
        <CardHeader>
          <div>
            <CardTitle>Perfil da empresa</CardTitle>
            <CardDescription>
              {updatedAt
                ? `Última alteração em ${formatDateTime(updatedAt)}${updatedBy ? ` por ${updatedBy}` : ""}.`
                : "Ainda não preenchido."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <CompanyForm
            readOnly={!can(auth.user, "settings:manage")}
            defaults={{
              name: profile.name,
              legalName: profile.legalName ?? "",
              document: formatDocument(profile.document),
              email: profile.email ?? "",
              phone: formatPhone(profile.phone),
              website: profile.website ?? "",
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
