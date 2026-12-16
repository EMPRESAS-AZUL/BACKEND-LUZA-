"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { EmptyState } from "@/components/feedback/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox, FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { createCatalogItemAction, deleteCatalogItemAction, updateCatalogItemAction } from "../actions";
import type { CatalogKind } from "../schemas";

export type CatalogItem = { id: string; name: string; description: string | null; active: boolean; usage: number };

type FieldErrors = Partial<Record<"name" | "description", string>>;

function CatalogItemDialog({
  kind,
  item,
  trigger,
  title,
}: {
  kind: CatalogKind;
  item?: CatalogItem;
  trigger: React.ReactNode;
  title: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [active, setActive] = useState(item?.active ?? true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setName(item?.name ?? "");
      setDescription(item?.description ?? "");
      setActive(item?.active ?? true);
      setFieldErrors({});
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setFieldErrors({ name: "Campo obrigatório." });
      return;
    }
    const payload = { name, description, active };
    startTransition(async () => {
      const result = item ? await updateCatalogItemAction(kind, item.id, payload) : await createCatalogItemAction(kind, payload);
      if (handleActionResult(result)) {
        setOpen(false);
        router.refresh();
      } else if (result.error.fieldErrors) {
        setFieldErrors({ name: result.error.fieldErrors.name?.[0], description: result.error.fieldErrors.description?.[0] });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent size="sm">
        <form onSubmit={submit} noValidate className="contents">
          <DialogHeader title={title} />
          <DialogBody className="flex flex-col gap-4">
            <FormField label="Nome" error={fieldErrors.name} required>
              {(control) => <Input {...control} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoFocus />}
            </FormField>
            <FormField label="Descrição" error={fieldErrors.description}>
              {(control) => (
                <Textarea {...control} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={300} />
              )}
            </FormField>
            <Checkbox
              label="Ativo"
              description="Itens inativos deixam de aparecer nos formulários, mas continuam nos registros existentes."
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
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

/** Lista editável de um catálogo simples do CRM (origens de lead ou segmentos). */
export function CatalogManager({
  kind,
  items,
  canManage,
  noun,
}: {
  kind: CatalogKind;
  items: CatalogItem[];
  canManage: boolean;
  noun: { singular: string; plural: string; newLabel: string };
}) {
  const router = useRouter();

  return (
    <div className="flex flex-col">
      {canManage ? (
        <div className="flex justify-end border-b border-line-soft px-5 py-3">
          <CatalogItemDialog
            kind={kind}
            title={noun.newLabel}
            trigger={
              <Button size="sm" variant="secondary">
                <Plus /> {noun.newLabel}
              </Button>
            }
          />
        </div>
      ) : null}
      {items.length === 0 ? (
        <EmptyState compact title={`Nenhum(a) ${noun.singular.toLowerCase()} cadastrado(a)`} />
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm text-ink">
                  <span className="truncate">{item.name}</span>
                  {item.active ? null : <Badge>Inativo</Badge>}
                </p>
                {item.description ? <p className="truncate text-xs text-ink-3">{item.description}</p> : null}
              </div>
              <span className="tabular shrink-0 text-xs text-ink-3">
                {item.usage === 0 ? "Sem uso" : `${item.usage} registro(s)`}
              </span>
              {canManage ? (
                <div className="flex shrink-0 gap-1">
                  <CatalogItemDialog
                    kind={kind}
                    item={item}
                    title={`Editar ${noun.singular.toLowerCase()}`}
                    trigger={
                      <Button size="icon-sm" variant="ghost" aria-label={`Editar ${item.name}`}>
                        <Pencil />
                      </Button>
                    }
                  />
                  {item.usage > 0 ? (
                    <Tooltip content="Em uso: desative em vez de excluir">
                      <span>
                        <Button size="icon-sm" variant="ghost" disabled aria-label={`Excluir ${item.name} (indisponível: em uso)`}>
                          <Trash2 />
                        </Button>
                      </span>
                    </Tooltip>
                  ) : (
                    <ConfirmDialog
                      trigger={
                        <Button size="icon-sm" variant="ghost" aria-label={`Excluir ${item.name}`}>
                          <Trash2 />
                        </Button>
                      }
                      title={`Excluir "${item.name}"?`}
                      description="O item não está vinculado a nenhum registro. Esta ação não pode ser desfeita."
                      confirmLabel="Excluir"
                      onConfirm={async () => {
                        const result = await deleteCatalogItemAction(kind, item.id);
                        if (handleActionResult(result)) {
                          router.refresh();
                          return true;
                        }
                        return false;
                      }}
                    />
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
