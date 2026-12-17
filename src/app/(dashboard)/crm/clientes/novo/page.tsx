import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { ClientForm } from "@/features/crm/clients/components/client-form";
import { listOwnerOptions, listSegmentOptions, listSourceOptions } from "@/features/crm/shared/lookups";

export const metadata: Metadata = { title: "Novo cliente" };

export default async function NewClientPage() {
  const auth = await authorizePage("clients:create");
  if (!auth.allowed) return <AccessDenied permission="clients:create" />;
  const [owners, sources, segments] = await Promise.all([listOwnerOptions(auth.user), listSourceOptions(auth.user), listSegmentOptions(auth.user)]);

  return (
    <>
      <PageHeader
        title="Novo cliente"
        description="Cadastre uma pessoa física ou jurídica. Contatos e endereços são adicionados em seguida."
        breadcrumbs={[{ label: "CRM" }, { label: "Clientes", href: "/crm/clientes" }, { label: "Novo" }]}
      />
      <Card className="max-w-3xl">
        <CardContent>
          <ClientForm mode="create" owners={owners} sources={sources} segments={segments} />
        </CardContent>
      </Card>
    </>
  );
}
