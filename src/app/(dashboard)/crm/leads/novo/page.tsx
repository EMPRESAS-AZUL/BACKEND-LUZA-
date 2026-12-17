import type { Metadata } from "next";
import { AccessDenied } from "@/components/feedback/access-denied";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { LeadForm } from "@/features/crm/leads/components/lead-form";
import { listOwnerOptions, listSegmentOptions, listSourceOptions } from "@/features/crm/shared/lookups";

export const metadata: Metadata = { title: "Novo lead" };

export default async function NewLeadPage() {
  const auth = await authorizePage("leads:create");
  if (!auth.allowed) return <AccessDenied permission="leads:create" />;
  const canAssign = can(auth.user, "leads:assign");
  const [sources, segments, owners] = await Promise.all([
    listSourceOptions(auth.user),
    listSegmentOptions(auth.user),
    canAssign ? listOwnerOptions(auth.user) : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="Novo lead"
        description="Registre um contato interessado. Sem responsável definido, o lead fica com você."
        breadcrumbs={[{ label: "CRM" }, { label: "Leads", href: "/crm/leads" }, { label: "Novo" }]}
      />
      <Card className="max-w-3xl">
        <CardContent>
          <LeadForm mode="create" owners={owners} sources={sources} segments={segments} canAssign={canAssign} />
        </CardContent>
      </Card>
    </>
  );
}
