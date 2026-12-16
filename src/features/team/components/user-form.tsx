"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PASSWORD_MIN_LENGTH } from "@/core/auth/password-policy";
import { createUserAction, updateUserAction } from "../actions";
import { userCreateSchema, userUpdateSchema, type UserCreateInput } from "../schemas";

type Option = { id: string; name: string; description?: string | null };

type UserFormProps = {
  mode: "create" | "edit";
  userId?: string;
  defaults?: Partial<UserCreateInput>;
  roles: Option[];
  departments: Option[];
  canGrantSuperAdmin: boolean;
  superAdminRoleId?: string;
};

export function UserForm({ mode, userId, defaults, roles, departments, canGrantSuperAdmin, superAdminRoleId }: UserFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const schema = mode === "create" ? userCreateSchema : userUpdateSchema;
  const form = useForm<UserCreateInput>({
    resolver: formResolver<UserCreateInput>(schema),
    defaultValues: {
      name: "",
      email: "",
      jobTitle: "",
      phone: "",
      departmentId: "",
      roleIds: [],
      password: "",
      passwordConfirmation: "",
      ...defaults,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (mode === "create") {
        const result = await createUserAction(values);
        if (handleActionResult(result, form)) router.push(`/equipe/usuarios/${result.data.id}`);
      } else if (userId) {
        const result = await updateUserAction(userId, values);
        if (handleActionResult(result, form)) router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nome completo" error={errors.name?.message} required>
          {(control) => <Input {...control} {...form.register("name")} autoComplete="off" />}
        </FormField>
        <FormField label="E-mail corporativo" error={errors.email?.message} required>
          {(control) => <Input {...control} {...form.register("email")} type="email" autoComplete="off" />}
        </FormField>
        <FormField label="Cargo" error={errors.jobTitle?.message}>
          {(control) => <Input {...control} {...form.register("jobTitle")} />}
        </FormField>
        <FormField label="Telefone" error={errors.phone?.message}>
          {(control) => <Input {...control} {...form.register("phone")} inputMode="tel" placeholder="(11) 91234-5678" />}
        </FormField>
        <FormField label="Departamento" error={errors.departmentId?.message}>
          {(control) => (
            <NativeSelect
              {...control}
              {...form.register("departmentId")}
              placeholder="Sem departamento"
              options={departments.map((department) => ({ value: department.id, label: department.name }))}
            />
          )}
        </FormField>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium text-ink-2">
          Funções <span className="text-danger" aria-hidden>*</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {roles.map((role) => {
            const disabled = role.id === superAdminRoleId && !canGrantSuperAdmin;
            return (
              <label
                key={role.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line p-2.5 has-[:checked]:border-ink-3/50 has-[:checked]:bg-panel-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
              >
                <input
                  type="checkbox"
                  value={role.id}
                  disabled={disabled}
                  {...form.register("roleIds")}
                  className="mt-0.5 size-4 accent-[var(--navy)]"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">{role.name}</span>
                  {role.description ? <span className="block text-xs text-ink-3">{role.description}</span> : null}
                </span>
              </label>
            );
          })}
        </div>
        {errors.roleIds?.message ? <p className="text-xs font-medium text-danger">{errors.roleIds.message}</p> : null}
      </fieldset>

      {mode === "create" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Senha inicial"
            error={errors.password?.message}
            hint={`Mínimo de ${PASSWORD_MIN_LENGTH} caracteres, com letras e números. Compartilhe por um canal seguro.`}
            required
          >
            {(control) => <Input {...control} {...form.register("password")} type="password" autoComplete="new-password" />}
          </FormField>
          <FormField label="Confirmar senha" error={errors.passwordConfirmation?.message} required>
            {(control) => (
              <Input {...control} {...form.register("passwordConfirmation")} type="password" autoComplete="new-password" />
            )}
          </FormField>
        </div>
      ) : null}

      <div className="flex justify-end gap-2 border-t border-line-soft pt-4">
        <Button variant="ghost" onClick={() => router.back()} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          {mode === "create" ? "Criar usuário" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
