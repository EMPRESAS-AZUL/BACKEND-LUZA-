"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ActionResult } from "@/core/errors/action-result";
import { handleActionResult } from "./action-form";

type ActionButtonProps = Omit<ButtonProps, "onClick" | "children"> & {
  /** Server Action já vinculada aos argumentos (ex.: `acao.bind(null, id)`). */
  action: () => Promise<ActionResult<unknown>>;
  children: ReactNode;
  confirm?: { title: string; description: ReactNode; confirmLabel?: string; tone?: "danger" | "primary" };
};

/** Botão que executa uma Server Action, mostra o resultado e atualiza a página. */
export function ActionButton({ action, children, confirm, variant = "secondary", size = "sm", ...props }: ActionButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  async function run(): Promise<boolean> {
    const result = await action();
    const ok = handleActionResult(result);
    if (ok) router.refresh();
    return ok;
  }

  if (confirm) {
    return (
      <ConfirmDialog
        trigger={
          <Button variant={variant} size={size} {...props}>
            {children}
          </Button>
        }
        title={confirm.title}
        description={confirm.description}
        confirmLabel={confirm.confirmLabel}
        tone={confirm.tone}
        onConfirm={run}
      />
    );
  }
  return (
    <Button variant={variant} size={size} loading={pending} {...props} onClick={() => startTransition(async () => void (await run()))}>
      {children}
    </Button>
  );
}
