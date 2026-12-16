import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Exibido quando o usuário está autenticado, mas não possui a permissão exigida.
 * A verificação é feita no servidor; esta tela apenas comunica o resultado.
 */
export function AccessDenied({ permission }: { permission?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-warning-soft text-warning">
        <ShieldAlert className="size-5" aria-hidden />
      </span>
      <div className="max-w-md">
        <h1 className="text-base font-semibold text-ink">Acesso não permitido</h1>
        <p className="mt-1 text-sm text-ink-2">
          Seu perfil não possui permissão para acessar esta área. Se precisar dela, solicite a um administrador.
        </p>
        {permission ? (
          <p className="mt-2 font-mono text-xs text-ink-3">Permissão necessária: {permission}</p>
        ) : null}
      </div>
      <Button asChild variant="secondary">
        <Link href="/">Ir para o início</Link>
      </Button>
    </div>
  );
}
