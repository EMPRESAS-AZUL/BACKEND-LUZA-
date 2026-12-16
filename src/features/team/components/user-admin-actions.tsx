"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, LogOut, UserCheck, UserX } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { revokeUserSessionsAction, setUserStatusAction } from "../actions";
import { PasswordForm } from "./password-form";

export function UserAdminActions({
  userId,
  userName,
  status,
  isSelf,
  activeSessions,
}: {
  userId: string;
  userName: string;
  status: "ACTIVE" | "INACTIVE" | "BLOCKED";
  isSelf: boolean;
  activeSessions: number;
}) {
  const router = useRouter();
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <div className="flex flex-wrap gap-2">
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary" size="sm">
            <KeyRound /> Redefinir senha
          </Button>
        </DialogTrigger>
        <DialogContent size="sm">
          <DialogHeader
            title="Redefinir senha"
            description={`Defina uma nova senha para ${userName}. Todas as sessões ativas do usuário serão encerradas.`}
          />
          <DialogBody>
            <PasswordForm mode="reset" userId={userId} onDone={() => setResetOpen(false)} />
          </DialogBody>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        trigger={
          <Button variant="secondary" size="sm" disabled={activeSessions === 0}>
            <LogOut /> Encerrar sessões
          </Button>
        }
        title="Encerrar sessões"
        description={
          isSelf
            ? "Suas outras sessões serão encerradas. A sessão atual continuará ativa."
            : `As ${activeSessions} sessão(ões) ativas de ${userName} serão encerradas imediatamente.`
        }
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

      {isSelf ? null : status === "ACTIVE" ? (
        <ConfirmDialog
          trigger={
            <Button variant="danger-ghost" size="sm">
              <UserX /> Desativar acesso
            </Button>
          }
          title="Desativar usuário"
          description={`${userName} perderá o acesso imediatamente e todas as sessões serão encerradas. Os registros vinculados são preservados.`}
          confirmLabel="Desativar"
          onConfirm={async () => {
            const result = await setUserStatusAction(userId, "INACTIVE");
            if (handleActionResult(result)) router.refresh();
            return result.ok;
          }}
        />
      ) : (
        <ConfirmDialog
          trigger={
            <Button variant="secondary" size="sm">
              <UserCheck /> Reativar acesso
            </Button>
          }
          title="Reativar usuário"
          description={`${userName} voltará a acessar a plataforma com as funções atuais.`}
          confirmLabel="Reativar"
          tone="primary"
          onConfirm={async () => {
            const result = await setUserStatusAction(userId, "ACTIVE");
            if (handleActionResult(result)) router.refresh();
            return result.ok;
          }}
        />
      )}
    </div>
  );
}
