"use client";

import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Mostra a senha provisória UMA vez (não fica salva em lugar nenhum).
 * O envio automático por e-mail ainda não está configurado.
 */
export function CredentialsNotice({ email, temporaryPassword, onClose }: { email: string; temporaryPassword: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(`Acesso à plataforma Azul\nE-mail: ${email}\nSenha provisória: ${temporaryPassword}\n(troque no primeiro acesso)`);
    setCopied(true);
    toast.success("Credenciais copiadas.");
  }
  return (
    <div className="flex flex-col gap-3 rounded-surface border border-warning/40 bg-warning-soft/40 p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
        <KeyRound className="size-4" aria-hidden /> Credenciais de primeiro acesso
      </p>
      <p className="text-sm text-ink-2">
        E-mail: <strong>{email}</strong>
        <br />
        Senha provisória: <code className="rounded bg-panel px-1.5 py-0.5 font-mono">{temporaryPassword}</code>
      </p>
      <p className="text-xs text-ink-2">
        Esta senha aparece só agora. Entregue ao cliente por um canal seguro; ele será obrigado a trocá-la no primeiro acesso. O
        envio automático por e-mail ainda não está configurado.
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={copy}>
          <Copy /> {copied ? "Copiado" : "Copiar"}
        </Button>
        <Button size="sm" variant="primary" onClick={onClose}>
          Concluir
        </Button>
      </div>
    </div>
  );
}
