import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Primitivas de tabela. O contêiner permite rolagem horizontal em telas estreitas;
 * colunas secundárias devem usar classes responsivas (ex.: `hidden md:table-cell`).
 */
export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full border-collapse text-sm", className)} {...props} />
    </div>
  );
}

export function THead({ className, ...props }: ComponentProps<"thead">) {
  return <thead className={cn("bg-panel-2/70", className)} {...props} />;
}

export function TBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody className={cn("[&>tr:last-child]:border-b-0", className)} {...props} />;
}

export function TR({ className, ...props }: ComponentProps<"tr">) {
  return (
    <tr className={cn("border-b border-line-soft transition-colors hover:bg-panel-2/60", className)} {...props} />
  );
}

export function TH({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "h-9 px-4 text-left align-middle text-[11px] font-semibold tracking-wide whitespace-nowrap text-ink-3 uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("h-row px-4 align-middle text-ink", className)} {...props} />;
}
