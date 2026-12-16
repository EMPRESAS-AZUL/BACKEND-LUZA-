import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";

export function ErrorState({
  title = "Não foi possível carregar esta área",
  description = "Ocorreu um erro inesperado. Tente novamente; se o problema persistir, informe o administrador.",
  action,
  reference,
}: {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  reference?: string;
}) {
  return (
    <div role="alert" className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="size-5" aria-hidden />
      </span>
      <div className="max-w-md">
        <h1 className="text-base font-semibold text-ink">{title}</h1>
        <p className="mt-1 text-sm text-ink-2">{description}</p>
        {reference ? <p className="mt-2 font-mono text-xs text-ink-3">Referência: {reference}</p> : null}
      </div>
      {action}
    </div>
  );
}
