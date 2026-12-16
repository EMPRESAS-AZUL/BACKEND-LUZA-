import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const controlClasses = cn(
  "w-full rounded-md border border-line bg-panel px-3 text-sm text-ink",
  "placeholder:text-ink-3 transition-colors",
  "hover:border-ink-3/60 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25",
  "disabled:cursor-not-allowed disabled:bg-panel-2 disabled:opacity-70",
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/25",
);

export function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  return <input type={type} className={cn(controlClasses, "h-control", className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} className={cn(controlClasses, "min-h-20 py-2 leading-relaxed", className)} {...props} />;
}
