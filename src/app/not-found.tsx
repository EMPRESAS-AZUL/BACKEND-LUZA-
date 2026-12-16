import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-panel-2 text-ink-3 ring-1 ring-line">
        <Compass className="size-5" aria-hidden />
      </span>
      <div className="max-w-md">
        <h1 className="text-base font-semibold text-ink">Página não encontrada</h1>
        <p className="mt-1 text-sm text-ink-2">O endereço não existe ou o registro foi removido.</p>
      </div>
      <Button asChild variant="secondary">
        <Link href="/">Ir para o início</Link>
      </Button>
    </div>
  );
}
