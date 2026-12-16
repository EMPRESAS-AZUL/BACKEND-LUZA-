"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { deleteDealAction, moveDealAction } from "../actions";

type Stage = { id: string; name: string; kind: "OPEN" | "WON" | "LOST" };

/** Troca de etapa fora do Kanban (página da oportunidade). Perda exige motivo. */
export function DealStageSelect({ dealId, stageId, stages }: { dealId: string; stageId: string; stages: Stage[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [lossTarget, setLossTarget] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

  function move(target: string, lostReason?: string) {
    const name = stages.find((stage) => stage.id === target)?.name ?? "";
    startTransition(async () => {
      const result = await moveDealAction(dealId, { stageId: target, lostReason });
      if (handleActionResult(result, undefined, { success: `Oportunidade movida para ${name}.` })) {
        setLossTarget(null);
        router.refresh();
      }
    });
  }

  function onChange(target: string) {
    if (target === stageId) return;
    if (stages.find((stage) => stage.id === target)?.kind === "LOST") {
      setReason("");
      setError(undefined);
      setLossTarget(target);
      return;
    }
    move(target);
  }

  function confirmLoss(event: FormEvent) {
    event.preventDefault();
    if (!lossTarget) return;
    if (!reason.trim()) {
      setError("Informe o motivo da perda.");
      return;
    }
    move(lossTarget, reason.trim());
  }

  return (
    <>
      <label className="flex items-center gap-2 text-sm text-ink-2">
        <span>Etapa</span>
        <NativeSelect
          value={stageId}
          disabled={pending}
          onChange={(event) => onChange(event.target.value)}
          options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
          className="w-48"
        />
      </label>
      <Dialog open={lossTarget !== null} onOpenChange={(open) => !open && setLossTarget(null)}>
        <DialogContent>
          <DialogHeader title="Registrar perda" description="O motivo fica no histórico da oportunidade." />
          <form onSubmit={confirmLoss} noValidate>
            <DialogBody>
              <FormField label="Motivo da perda" error={error} required>
                {(control) => <Textarea {...control} value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} />}
              </FormField>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setLossTarget(null)}>
                Cancelar
              </Button>
              <Button type="submit" variant="danger" loading={pending}>
                Marcar como perdida
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DeleteDealButton({ dealId, title }: { dealId: string; title: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="danger-ghost">
          <Trash2 /> Excluir
        </Button>
      }
      title="Excluir oportunidade?"
      description={`"${title}" sairá do pipeline e das listas. O histórico permanece na auditoria.`}
      confirmLabel="Excluir"
      onConfirm={async () => {
        const result = await deleteDealAction(dealId);
        if (handleActionResult(result)) {
          router.push("/crm/oportunidades");
          return true;
        }
        return false;
      }}
    />
  );
}
