"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { STAGE_COLOR_CLASS, STAGE_KIND, stageDotClass } from "@/features/crm/shared/labels";
import { cn } from "@/lib/utils";
import { createStageAction, deleteStageAction, moveStageAction, updateStageAction } from "../actions";
import { STAGE_COLORS } from "../schemas";

export type StageRow = {
  id: string;
  name: string;
  kind: "OPEN" | "WON" | "LOST";
  probability: number;
  color: string | null;
  active: boolean;
  dealCount: number;
};

type StageErrors = Partial<Record<"name" | "probability" | "kind", string>>;

const KIND_OPTIONS = (Object.keys(STAGE_KIND) as StageRow["kind"][]).map((kind) => ({ value: kind, label: STAGE_KIND[kind].label }));
const COLOR_OPTIONS = STAGE_COLORS.map((color) => ({ value: color, label: STAGE_COLOR_CLASS[color]?.label ?? color }));

function StageDialog({ pipelineId, stage, trigger }: { pipelineId: string; stage?: StageRow; trigger: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState({ name: "", kind: "OPEN" as StageRow["kind"], probability: "0", color: "", active: true });
  const [fieldErrors, setFieldErrors] = useState<StageErrors>({});

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setValues({
        name: stage?.name ?? "",
        kind: stage?.kind ?? "OPEN",
        probability: String(stage?.probability ?? 0),
        color: stage?.color ?? "",
        active: stage?.active ?? true,
      });
      setFieldErrors({});
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!values.name.trim()) {
      setFieldErrors({ name: "Campo obrigatório." });
      return;
    }
    const payload = { ...values, color: values.color || null };
    startTransition(async () => {
      const result = stage ? await updateStageAction(stage.id, payload) : await createStageAction(pipelineId, payload);
      if (handleActionResult(result)) {
        setOpen(false);
        router.refresh();
      } else if (result.error.fieldErrors) {
        const errors = result.error.fieldErrors;
        setFieldErrors({ name: errors.name?.[0], probability: errors.probability?.[0], kind: errors.kind?.[0] });
      }
    });
  }

  const kindLocked = Boolean(stage && stage.dealCount > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent size="sm">
        <form onSubmit={submit} noValidate className="contents">
          <DialogHeader title={stage ? "Editar etapa" : "Nova etapa"} />
          <DialogBody className="flex flex-col gap-4">
            <FormField label="Nome" error={fieldErrors.name} required>
              {(control) => (
                <Input
                  {...control}
                  value={values.name}
                  onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
                  maxLength={80}
                  autoFocus
                />
              )}
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Tipo"
                error={fieldErrors.kind}
                hint={kindLocked ? "Bloqueado: há oportunidades nesta etapa." : "Ganho e perdido concluem a oportunidade."}
              >
                {(control) => (
                  <NativeSelect
                    {...control}
                    options={KIND_OPTIONS}
                    value={values.kind}
                    disabled={kindLocked}
                    onChange={(event) => setValues((current) => ({ ...current, kind: event.target.value as StageRow["kind"] }))}
                  />
                )}
              </FormField>
              <FormField label="Probabilidade (%)" error={fieldErrors.probability}>
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={values.probability}
                    onChange={(event) => setValues((current) => ({ ...current, probability: event.target.value }))}
                  />
                )}
              </FormField>
            </div>
            <FormField label="Cor de identificação">
              {(control) => (
                <NativeSelect
                  {...control}
                  options={COLOR_OPTIONS}
                  placeholder="Sem cor"
                  value={values.color}
                  onChange={(event) => setValues((current) => ({ ...current, color: event.target.value }))}
                />
              )}
            </FormField>
            <Checkbox
              label="Ativa"
              description="Etapas inativas não aparecem no Kanban. Só é possível desativar etapas vazias."
              checked={values.active}
              onChange={(event) => setValues((current) => ({ ...current, active: event.target.checked }))}
            />
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" loading={pending}>
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Configuração das etapas do pipeline: ordem, tipo, probabilidade padrão, cor e status. */
export function StageManager({ pipelineId, stages, canManage }: { pipelineId: string; stages: StageRow[]; canManage: boolean }) {
  const router = useRouter();
  const [moving, startMoving] = useTransition();

  function move(stageId: string, direction: "up" | "down") {
    startMoving(async () => {
      const result = await moveStageAction(stageId, direction);
      if (handleActionResult(result)) router.refresh();
    });
  }

  return (
    <div className="flex flex-col">
      {canManage ? (
        <div className="flex justify-end border-b border-line-soft px-5 py-3">
          <StageDialog
            pipelineId={pipelineId}
            trigger={
              <Button size="sm" variant="secondary">
                <Plus /> Nova etapa
              </Button>
            }
          />
        </div>
      ) : null}
      <ol className="divide-y divide-line-soft">
        {stages.map((stage, index) => (
          <li key={stage.id} className={cn("flex items-center gap-3 px-5 py-2.5", !stage.active && "opacity-60")}>
            <span className="tabular w-5 shrink-0 text-right text-xs text-ink-3">{index + 1}</span>
            <span className={cn("size-2.5 shrink-0 rounded-full", stageDotClass(stage.color))} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm text-ink">
                <span className="truncate">{stage.name}</span>
                {/* "Em andamento" é o tipo padrão; só os tipos que concluem a oportunidade recebem selo. */}
                {stage.kind === "OPEN" ? null : <Badge tone={STAGE_KIND[stage.kind].tone}>{STAGE_KIND[stage.kind].label}</Badge>}
                {stage.active ? null : <Badge>Inativa</Badge>}
              </p>
            </div>
            <span className="tabular hidden w-16 shrink-0 text-right text-xs text-ink-2 sm:block">{stage.probability}%</span>
            <span className="tabular hidden w-28 shrink-0 text-right text-xs text-ink-3 sm:block">
              {stage.dealCount === 0 ? "Sem oportunidades" : `${stage.dealCount} oportunidade(s)`}
            </span>
            {canManage ? (
              <div className="flex shrink-0 gap-0.5">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Mover ${stage.name} para cima`}
                  disabled={index === 0 || moving}
                  onClick={() => move(stage.id, "up")}
                >
                  <ArrowUp />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Mover ${stage.name} para baixo`}
                  disabled={index === stages.length - 1 || moving}
                  onClick={() => move(stage.id, "down")}
                >
                  <ArrowDown />
                </Button>
                <StageDialog
                  pipelineId={pipelineId}
                  stage={stage}
                  trigger={
                    <Button size="icon-sm" variant="ghost" aria-label={`Editar ${stage.name}`}>
                      <Pencil />
                    </Button>
                  }
                />
                <ConfirmDialog
                  trigger={
                    <Button size="icon-sm" variant="ghost" aria-label={`Excluir ${stage.name}`} disabled={stage.dealCount > 0}>
                      <Trash2 />
                    </Button>
                  }
                  title={`Excluir a etapa "${stage.name}"?`}
                  description="Só etapas que nunca receberam oportunidades podem ser excluídas. Nas demais, desative a etapa."
                  confirmLabel="Excluir"
                  onConfirm={async () => {
                    const result = await deleteStageAction(stage.id);
                    if (handleActionResult(result)) {
                      router.refresh();
                      return true;
                    }
                    return false;
                  }}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
