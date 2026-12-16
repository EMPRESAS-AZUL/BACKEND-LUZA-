"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteClientAction } from "../actions";

/** Exclusão lógica do cliente (bloqueada no servidor enquanto houver oportunidades em andamento). */
export function DeleteClientButton({ clientId, name }: { clientId: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="danger-ghost">
          <Trash2 /> Excluir
        </Button>
      }
      title="Excluir cliente?"
      description={`"${name}" deixará de aparecer nas listas. Contatos, endereços e histórico ficam preservados para auditoria.`}
      confirmLabel="Excluir cliente"
      onConfirm={async () => {
        const result = await deleteClientAction(clientId);
        if (handleActionResult(result)) {
          router.push("/crm/clientes");
          return true;
        }
        return false;
      }}
    />
  );
}
