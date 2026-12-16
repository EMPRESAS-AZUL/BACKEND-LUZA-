import { cn } from "@/lib/utils";

/** Marca da LuzIA: monograma geométrico com ponto de luz dourado. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7", className)} aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill="var(--navy)" />
      <path d="M10 8.5v15h12" fill="none" stroke="var(--on-navy)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="21.5" cy="10.5" r="2.6" fill="var(--gold-mark)" />
    </svg>
  );
}

export function Logo({ className, subtitle }: { className?: string; subtitle?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight text-ink">
          Luz<span className="text-gold">IA</span>
        </span>
        {subtitle ? <span className="mt-0.5 text-[10px] font-medium tracking-wide text-ink-3 uppercase">{subtitle}</span> : null}
      </span>
    </span>
  );
}
