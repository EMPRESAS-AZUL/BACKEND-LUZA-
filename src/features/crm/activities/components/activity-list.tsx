"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Ban, CalendarClock, Check, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDateTime, toDateTimeInputValue } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ACTIVITY_STATUS, ACTIVITY_TYPE } from "../../shared/labels";
import { deleteActivityAction, setActivityStatusAction } from "../actions";
import { ActivityForm } from "./activity-form";

type Option = { id: string; name: string };

export type ActivityListItem = {
  id: string;
  type: keyof typeof ACTIVITY_TYPE;
  subject: string;
  description: string | null;
  dueAt: Date | null;
  status: keyof typeof ACTIVITY_STATUS;
  completedAt: Date | null;
  owner: { id: string; name: string };
  lead: { id: string; name: string } | null;
  client: { id: string; name: string } | null;
  deal: { id: string; title: string } | null;
  /** Pendente e vencida no momento da consulta. */
  overdue: boolean;
};

type Permissions = { canUpdate: boolean; canDelete: boolean; canAssign: boolean };

function ActivityRow({
  activity,
  permissions,
  owners,
  showLinks,
  highlighted,
}: {
  activity: ActivityListItem;
  permissions: Permissions;
  owners: Option[];
  showLinks: boolean;
  highlighted: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const overdue = activity.overdue;
  const done = activity.status === "DONE";

  function changeStatus(status: "PENDING" | "DONE" | "CANCELED") {
    startTransition(async () => {
      const result = await setActivityStatusAction(activity.id, status);
      if (handleActionResult(result)) router.refresh();
    });
  }

  return (
    <li
      id={`atividade-${activity.id}`}
      className={cn("flex items-start gap-3 px-5 py-3", highlighted && "bg-gold-soft/60", activity.status === "CANCELED" && "opacity-60")}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Reabrir "${activity.subject}"` : `Concluir "${activity.subject}"`}
        disabled={!permissions.canUpdate || pending || activity.status === "CANCELED"}
        onClick={() => changeStatus(done ? "PENDING" : "DONE")}
        className={cn(
          "mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed",
          done ? "border-success bg-success text-on-accent" : "border-ink-3/60 hover:border-ink-2",
        )}
      >
        {done ? <Check className="size-3" aria-hidden /> : null}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm text-ink", done && "text-ink-3 line-through")}>{activity.subject}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
          <span>{ACTIVITY_TYPE[activity.type].label}</span>
          {activity.dueAt ? (
            <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-danger")}>
              <CalendarClock className="size-3" aria-hidden />
              {formatDateTime(activity.dueAt)}
              {overdue ? " · atrasada" : ""}
            </span>
          ) : null}
          <span>· {activity.owner.name}</span>
          {activity.status !== "PENDING" ? <Badge tone={ACTIVITY_STATUS[activity.status].tone}>{ACTIVITY_STATUS[activity.status].label}</Badge> : null}
        </p>
        {showLinks && (activity.lead || activity.client || activity.deal) ? (
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
            {activity.lead ? (
              <Link className="text-info hover:underline" href={`/crm/leads/${activity.lead.id}`}>
                Lead: {activity.lead.name}
              </Link>
            ) : null}
            {activity.client ? (
              <Link className="text-info hover:underline" href={`/crm/clientes/${activity.client.id}`}>
                Cliente: {activity.client.name}
              </Link>
            ) : null}
            {activity.deal ? (
              <Link className="text-info hover:underline" href={`/crm/oportunidades/${activity.deal.id}`}>
                Oportunidade: {activity.deal.title}
              </Link>
            ) : null}
          </p>
        ) : null}
        {activity.description ? <p className="mt-1 text-xs whitespace-pre-line text-ink-2">{activity.description}</p> : null}
      </div>
      {permissions.canUpdate || permissions.canDelete ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label={`Ações de "${activity.subject}"`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {permissions.canUpdate ? (
              <>
                <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                  <Pencil /> Editar
                </DropdownMenuItem>
                {activity.status === "PENDING" ? (
                  <DropdownMenuItem onSelect={() => changeStatus("CANCELED")}>
                    <Ban /> Cancelar atividade
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => changeStatus("PENDING")}>
                    <RotateCcw /> Reabrir
                  </DropdownMenuItem>
                )}
              </>
            ) : null}
            {permissions.canDelete ? (
              <DropdownMenuItem tone="danger" onSelect={() => setDeleteOpen(true)}>
                <Trash2 /> Excluir
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent size="lg">
          <DialogHeader title="Editar atividade" />
          <DialogBody>
            <ActivityForm
              mode="edit"
              activityId={activity.id}
              owners={owners}
              canAssign={permissions.canAssign}
              defaults={{
                type: activity.type,
                subject: activity.subject,
                description: activity.description ?? "",
                dueAt: toDateTimeInputValue(activity.dueAt),
                ownerId: activity.owner.id,
              }}
              onDone={() => setEditOpen(false)}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Excluir atividade?"
        description={`"${activity.subject}" será excluída definitivamente. A exclusão fica registrada na auditoria.`}
        confirmLabel="Excluir"
        onConfirm={async () => {
          const result = await deleteActivityAction(activity.id);
          if (handleActionResult(result)) {
            router.refresh();
            return true;
          }
          return false;
        }}
      />
    </li>
  );
}

export function ActivityList({
  items,
  permissions,
  owners,
  showLinks = false,
  highlightId,
}: {
  items: ActivityListItem[];
  permissions: Permissions;
  owners: Option[];
  showLinks?: boolean;
  highlightId?: string;
}) {
  return (
    <ul className="divide-y divide-line-soft">
      {items.map((activity) => (
        <ActivityRow
          key={activity.id}
          activity={activity}
          permissions={permissions}
          owners={owners}
          showLinks={showLinks}
          highlighted={activity.id === highlightId}
        />
      ))}
    </ul>
  );
}
