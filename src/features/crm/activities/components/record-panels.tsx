import { CalendarCheck } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { Actor } from "@/core/auth/types";
import { can } from "@/core/permissions/access";
import { listActivitiesFor, listNotesFor } from "../queries";
import { ActivityList } from "./activity-list";
import { NewActivityButton } from "./activity-form";
import { NotesPanel } from "./notes-panel";

type Target = { leadId?: string; clientId?: string; dealId?: string };
type Option = { id: string; name: string };

/**
 * Atividades e anotações de um registro do CRM (lead, cliente ou oportunidade).
 * Componente de servidor: busca os dados no escopo do usuário e delega as ações aos componentes cliente.
 */
export async function RecordActivityPanels({ actor, target, owners }: { actor: Actor; target: Target; owners: Option[] }) {
  if (!can(actor, "activities:read")) return null;
  const [activities, notes] = await Promise.all([listActivitiesFor(actor, target), listNotesFor(actor, target)]);
  const canCreate = can(actor, "activities:create");
  const canAssign = can(actor, "activities:view_all");
  const permissions = { canUpdate: can(actor, "activities:update"), canDelete: can(actor, "activities:delete"), canAssign };

  return (
    <>
      <Card>
        <CardHeader className="items-center">
          <CardTitle>Atividades</CardTitle>
          {canCreate ? <NewActivityButton defaults={target} owners={owners} canAssign={canAssign} /> : null}
        </CardHeader>
        {activities.length === 0 ? (
          <EmptyState compact icon={CalendarCheck} title="Nenhuma atividade" description="Ligações, reuniões e tarefas aparecem aqui." />
        ) : (
          <ActivityList items={activities} permissions={permissions} owners={owners} />
        )}
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Anotações</CardTitle>
        </CardHeader>
        <NotesPanel target={target} notes={notes} currentUserId={actor.id} canCreate={canCreate} canDeleteAny={permissions.canDelete} />
      </Card>
    </>
  );
}
