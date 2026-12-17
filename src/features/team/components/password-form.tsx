"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { formResolver, handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PASSWORD_MIN_LENGTH } from "@/core/auth/password-policy";
import { changeOwnPasswordAction, resetUserPasswordAction } from "../actions";
import { ownPasswordChangeSchema, passwordResetSchema, type OwnPasswordChangeInput } from "../schemas";

/** Troca da própria senha (mode "own") ou redefinição por administrador (mode "reset"). */
export function PasswordForm({
  mode,
  userId,
  onDone,
  redirectTo,
}: {
  mode: "own" | "reset";
  userId?: string;
  onDone?: () => void;
  /** Após sucesso, recarrega nesta rota (ex.: primeiro acesso). */
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<OwnPasswordChangeInput>({
    resolver: formResolver<OwnPasswordChangeInput>(mode === "own" ? ownPasswordChangeSchema : passwordResetSchema),
    defaultValues: { currentPassword: "", password: "", passwordConfirmation: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result =
        mode === "own" ? await changeOwnPasswordAction(values) : await resetUserPasswordAction(userId ?? "", values);
      if (handleActionResult(result, form)) {
        form.reset();
        onDone?.();
        if (redirectTo) {
          router.replace(redirectTo);
          router.refresh();
        }
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {mode === "own" ? (
        <FormField label="Senha atual" error={errors.currentPassword?.message} required>
          {(control) => <Input {...control} {...form.register("currentPassword")} type="password" autoComplete="current-password" />}
        </FormField>
      ) : null}
      <FormField
        label="Nova senha"
        error={errors.password?.message}
        hint={`Mínimo de ${PASSWORD_MIN_LENGTH} caracteres, com letras e números.`}
        required
      >
        {(control) => <Input {...control} {...form.register("password")} type="password" autoComplete="new-password" />}
      </FormField>
      <FormField label="Confirmar nova senha" error={errors.passwordConfirmation?.message} required>
        {(control) => <Input {...control} {...form.register("passwordConfirmation")} type="password" autoComplete="new-password" />}
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={pending}>
          {mode === "own" ? "Alterar senha" : "Redefinir senha"}
        </Button>
      </div>
    </form>
  );
}
