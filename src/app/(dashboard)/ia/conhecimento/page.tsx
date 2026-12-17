import type { Metadata } from "next";
import { BookOpen, Trash2 } from "lucide-react";
import { AccessDenied } from "@/components/feedback/access-denied";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/feedback/page-header";
import { ActionButton } from "@/components/forms/action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { authorizePage } from "@/core/auth/current-user";
import { deleteKnowledgeEntryAction, setKnowledgeEntryActiveAction } from "@/features/knowledge/actions";
import { KnowledgeEditor } from "@/features/knowledge/components/knowledge-editor";
import { KNOWLEDGE_KIND_LABEL, MAX_KNOWLEDGE_ENTRIES, listKnowledge } from "@/features/knowledge/service";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Base de conhecimento" };

export default async function KnowledgePage() {
  const auth = await authorizePage("knowledge:manage");
  if (!auth.allowed) return <AccessDenied permission="knowledge:manage" />;
  const entries = await listKnowledge(auth.user);

  return (
    <>
      <PageHeader
        title="Base de conhecimento"
        breadcrumbs={[{ label: "IA" }, { label: "Base de conhecimento" }]}
        description={`O que as agentes sabem sobre a sua empresa. É exclusiva da sua empresa e começou pelas respostas do quiz. ${entries.length} de ${MAX_KNOWLEDGE_ENTRIES} entradas.`}
        actions={entries.length < MAX_KNOWLEDGE_ENTRIES ? <KnowledgeEditor /> : null}
      />
      {entries.length === 0 ? (
        <EmptyState icon={BookOpen} title="Base vazia" description="Adicione informações sobre produtos, políticas e atendimento." />
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => (
            <Card key={entry.id} className={cn(!entry.active && "opacity-60")}>
              <CardContent className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-ink">{entry.title}</h2>
                  <Badge>{KNOWLEDGE_KIND_LABEL[entry.kind]}</Badge>
                  {entry.source === "ONBOARDING" ? <Badge tone="info">Do quiz</Badge> : null}
                  {!entry.active ? <Badge tone="warning">Desativada</Badge> : null}
                  <span className="text-xs text-ink-3">Atualizada {formatRelative(entry.updatedAt)}</span>
                  <div className="ml-auto flex gap-1">
                    <KnowledgeEditor entry={entry} />
                    <ActionButton variant="ghost" action={setKnowledgeEntryActiveAction.bind(null, entry.id, !entry.active)}>
                      {entry.active ? "Desativar" : "Ativar"}
                    </ActionButton>
                    {entry.source === "MANUAL" ? (
                      <ActionButton
                        variant="ghost"
                        aria-label={`Excluir ${entry.title}`}
                        action={deleteKnowledgeEntryAction.bind(null, entry.id)}
                        confirm={{ title: "Excluir informação?", description: `“${entry.title}” sairá da base de conhecimento.`, confirmLabel: "Excluir" }}
                      >
                        <Trash2 />
                      </ActionButton>
                    ) : null}
                  </div>
                </div>
                <p className="text-sm whitespace-pre-line text-ink-2">{entry.content}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
