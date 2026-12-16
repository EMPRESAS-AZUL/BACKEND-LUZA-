"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { MODULES, PERMISSIONS, type ModuleKey, type PermissionKey } from "@/core/permissions/catalog";
import { createRoleAction, deleteRoleAction, updateRoleAction } from "../actions";

type RoleFormProps = {
  mode: "create" | "edit";
  roleId?: string;
  isSystem?: boolean;
  readOnly?: boolean;
  canDelete?: boolean;
  defaults?: { name: string; description: string | null; permissions: string[] };
};

const GROUPED = (Object.keys(MODULES) as ModuleKey[]).map((moduleKey) => ({
  moduleKey,
  label: MODULES[moduleKey],
  permissions: (Object.keys(PERMISSIONS) as PermissionKey[]).filter((key) => PERMISSIONS[key].module === moduleKey),
}));

/** Matriz de permissões de uma função. O servidor valida cada chave contra o catálogo. */
export function RoleForm({ mode, roleId, isSystem = false, readOnly = false, canDelete = false, defaults }: RoleFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(defaults?.name ?? "");
  const [description, setDescription] = useState(defaults?.description ?? "");
  const [selected, setSelected] = useState<Set<string>>(new Set(defaults?.permissions ?? []));
  const [nameError, setNameError] = useState<string | undefined>();
  const total = useMemo(() => selected.size, [selected]);

  function toggle(key: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function toggleGroup(keys: string[], checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (checked) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setNameError("Campo obrigatório.");
      return;
    }
    setNameError(undefined);
    const payload = { name, description, permissions: [...selected] };
    startTransition(async () => {
      if (mode === "create") {
        const result = await createRoleAction(payload);
        if (handleActionResult(result)) router.push(`/equipe/funcoes/${result.data.id}`);
      } else if (roleId) {
        const result = await updateRoleAction(roleId, payload);
        if (handleActionResult(result)) router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nome da função" error={nameError} required hint={isSystem ? "Funções padrão mantêm o nome original." : undefined}>
          {(control) => (
            <Input {...control} value={name} onChange={(event) => setName(event.target.value)} disabled={readOnly || isSystem} maxLength={120} />
          )}
        </FormField>
        <FormField label="Descrição">
          {(control) => (
            <Textarea
              {...control}
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={readOnly}
              maxLength={500}
            />
          )}
        </FormField>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Permissões</h2>
        <p className="text-xs text-ink-3">{total} selecionada(s)</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {GROUPED.map((group) => {
          const allChecked = group.permissions.every((key) => selected.has(key));
          return (
            <fieldset key={group.moduleKey} className="rounded-lg border border-line">
              <legend className="sr-only">{group.label}</legend>
              <div className="flex items-center justify-between border-b border-line-soft bg-panel-2/60 px-3 py-2">
                <span className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{group.label}</span>
                {readOnly ? null : (
                  <button
                    type="button"
                    className="text-xs font-medium text-info hover:underline"
                    onClick={() => toggleGroup(group.permissions, !allChecked)}
                  >
                    {allChecked ? "Desmarcar todas" : "Marcar todas"}
                  </button>
                )}
              </div>
              <ul className="divide-y divide-line-soft">
                {group.permissions.map((key) => (
                  <li key={key}>
                    <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2 has-[:disabled]:cursor-default">
                      <input
                        type="checkbox"
                        checked={selected.has(key)}
                        onChange={(event) => toggle(key, event.target.checked)}
                        disabled={readOnly}
                        className="mt-0.5 size-4 accent-[var(--navy)]"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm text-ink">{PERMISSIONS[key].description}</span>
                        <span className="block font-mono text-[11px] text-ink-3">{key}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          );
        })}
      </div>

      {readOnly ? null : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-4">
          <div>
            {canDelete && roleId ? (
              <ConfirmDialog
                trigger={
                  <Button variant="danger-ghost">
                    <Trash2 /> Excluir função
                  </Button>
                }
                title="Excluir função"
                description="A função será removida permanentemente. Só é possível excluir funções sem usuários vinculados."
                confirmLabel="Excluir"
                onConfirm={async () => {
                  const result = await deleteRoleAction(roleId);
                  if (handleActionResult(result)) router.push("/equipe/funcoes");
                  return result.ok;
                }}
              />
            ) : null}
          </div>
          <Button type="submit" variant="primary" loading={pending}>
            {mode === "create" ? "Criar função" : "Salvar permissões"}
          </Button>
        </div>
      )}
    </form>
  );
}
