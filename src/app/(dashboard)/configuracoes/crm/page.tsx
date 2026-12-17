import type { Metadata } from "next";
import { Workflow } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { CatalogManager } from "@/features/settings/components/catalog-manager";
import { StageManager } from "@/features/settings/components/stage-manager";
import { getDefaultPipelineForSettings, listLeadSources, listSegments } from "@/features/settings/queries";

export const metadata: Metadata = { title: "CRM e pipeline" };

export default async function CrmSettingsPage() {
  const auth = await authorizePage("crm_settings:manage");
  if (!auth.allowed) return <AccessDenied permission="crm_settings:manage" />;
  const [pipeline, sources, segments] = await Promise.all([getDefaultPipelineForSettings(auth.user), listLeadSources(auth.user), listSegments(auth.user)]);

  return (
    <>
      <PageHeader
        title="CRM e pipeline"
        description="Etapas do funil de vendas e catálogos usados no cadastro de leads e clientes. Alterações são auditadas."
        breadcrumbs={[{ label: "Configurações" }, { label: "CRM e pipeline" }]}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="self-start">
          <CardHeader>
            <div>
              <CardTitle>{pipeline ? `Etapas — ${pipeline.name}` : "Etapas do pipeline"}</CardTitle>
              <CardDescription>
                A ordem define as colunas do Kanban. A probabilidade é aplicada às oportunidades que entram na etapa.
              </CardDescription>
            </div>
          </CardHeader>
          {pipeline ? (
            <StageManager pipelineId={pipeline.id} stages={pipeline.stages} canManage />
          ) : (
            <EmptyState
              icon={Workflow}
              title="Nenhum pipeline padrão"
              description="Execute o seed do banco (npm run db:seed) para criar o pipeline padrão."
            />
          )}
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Origens de lead</CardTitle>
                <CardDescription>De onde os contatos chegam.</CardDescription>
              </div>
            </CardHeader>
            <CatalogManager
              kind="leadSource"
              items={sources}
              canManage
              noun={{ singular: "Origem", plural: "Origens", newLabel: "Nova origem" }}
            />
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Segmentos</CardTitle>
                <CardDescription>Setores de atuação de leads e clientes.</CardDescription>
              </div>
            </CardHeader>
            <CatalogManager
              kind="segment"
              items={segments}
              canManage
              noun={{ singular: "Segmento", plural: "Segmentos", newLabel: "Novo segmento" }}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
