"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { revokeUserSessionsAction } from "@/features/team/actions";

/** Encerra todas as sessões do próprio usuário, exceto a atual. */
export function RevokeOtherSessionsButton({ userId, otherSessions }: { userId: string; otherSessions: number }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" size="sm" disabled={otherSessions === 0}>
          <LogOut /> Encerrar outras sessões
        </Button>
      }
      title="Encerrar outras sessões"
      description="Todos os outros dispositivos conectados à sua conta serão desconectados. Esta sessão continuará ativa."
      confirmLabel="Encerrar"
      onConfirm={async () => {
        const result = await revokeUserSessionsAction(userId);
        if (handleActionResult(result, undefined, { success: `${result.ok ? result.data : 0} sessão(ões) encerrada(s).` })) {
          router.refresh();
          return true;
        }
        return false;
      }}
    />
  );
}
