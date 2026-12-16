"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Path, Resolver, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import type { ActionResult } from "@/core/errors/action-result";

/**
 * Resolver que valida no navegador com o mesmo schema do servidor, mas entrega ao `onSubmit`
 * os valores **crus** digitados (sem as transformações do schema). A Server Action reaplica o
 * schema; assim a validação do servidor continua sendo a autoridade e o schema não precisa
 * aceitar a própria saída como entrada.
 */
export function formResolver<TValues extends FieldValues>(schema: z.ZodType<unknown, FieldValues>): Resolver<TValues> {
  return zodResolver(schema, undefined, { raw: true }) as unknown as Resolver<TValues>;
}

/**
 * Aplica o resultado de uma Server Action a um formulário:
 * - erros de campo do servidor são exibidos nos respectivos campos;
 * - a mensagem geral aparece como notificação.
 * Retorna `true` em caso de sucesso.
 */
export function handleActionResult<TValues extends FieldValues, TOutput extends FieldValues, TData>(
  result: ActionResult<TData>,
  form?: UseFormReturn<TValues, unknown, TOutput>,
  options: { success?: string } = {},
): result is { ok: true; data: TData; message?: string } {
  if (result.ok) {
    const message = options.success ?? result.message;
    if (message) toast.success(message);
    return true;
  }
  if (form && result.error.fieldErrors) {
    for (const [field, messages] of Object.entries(result.error.fieldErrors)) {
      const message = messages?.[0];
      if (message) form.setError(field as Path<TValues>, { type: "server", message });
    }
  }
  toast.error(result.error.message);
  return false;
}
