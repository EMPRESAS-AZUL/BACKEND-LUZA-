"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { syncAgentsAction } from "../actions";

/** Lê o cofre de novo e atualiza o catálogo (o cofre nunca é alterado). */
export function SyncAgentsButton({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      disabled={disabled || pending}
      onClick={() =>
        startTransition(async () => {
          const result = await syncAgentsAction();
          const summary = result.ok
            ? `Catálogo sincronizado: ${result.data.created} novas, ${result.data.updated} alteradas, ${result.data.unchanged} sem mudança${result.data.removed ? `, ${result.data.removed} fora do cofre` : ""}.`
            : undefined;
          if (handleActionResult(result, undefined, { success: summary })) router.refresh();
        })
      }
    >
      <RefreshCw className={pending ? "animate-spin motion-reduce:animate-none" : undefined} />
      {pending ? "Sincronizando…" : "Sincronizar com o cofre"}
    </Button>
  );
}
