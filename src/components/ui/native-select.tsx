import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { controlClasses } from "./input";

export type SelectOption = { value: string; label: string; disabled?: boolean };

type NativeSelectProps = ComponentProps<"select"> & {
  options: readonly SelectOption[];
  placeholder?: string;
};

/**
 * Seletor nativo estilizado: acessível por padrão, funciona bem em dispositivos móveis
 * e integra-se diretamente com formulários.
 */
export function NativeSelect({ className, options, placeholder, ...props }: NativeSelectProps) {
  return (
    <div className="relative">
      <select className={cn(controlClasses, "h-control appearance-none pr-9", className)} {...props}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-3"
        aria-hidden
      />
    </div>
  );
}
