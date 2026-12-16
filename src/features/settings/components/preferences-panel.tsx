"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Monitor, Moon, Rows3, Rows4, Sun } from "lucide-react";
import { toast } from "sonner";
import { applyDensity, applyTheme } from "@/components/layout/user-menu";
import { updatePreferencesAction } from "@/features/preferences/actions";
import { cn } from "@/lib/utils";

type Theme = "LIGHT" | "DARK" | "SYSTEM";
type Density = "COMFORTABLE" | "COMPACT";

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "LIGHT", label: "Claro", icon: Sun },
  { value: "DARK", label: "Escuro", icon: Moon },
  { value: "SYSTEM", label: "Do sistema", icon: Monitor },
];

const DENSITIES: { value: Density; label: string; description: string; icon: typeof Rows3 }[] = [
  { value: "COMFORTABLE", label: "Confortável", description: "Mais espaço entre os elementos.", icon: Rows3 },
  { value: "COMPACT", label: "Compacta", description: "Mais informação por tela.", icon: Rows4 },
];

function OptionCard({
  name,
  checked,
  onChange,
  icon: Icon,
  label,
  description,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  icon: typeof Sun;
  label: string;
  description?: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
        checked ? "border-ink-3/60 bg-panel-2" : "border-line hover:bg-panel-2/60",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-2" aria-hidden />
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? <span className="block text-xs text-ink-3">{description}</span> : null}
      </span>
      <span
        aria-hidden
        className={cn("ml-auto mt-1 size-3 shrink-0 rounded-full border", checked ? "border-navy bg-navy" : "border-line")}
      />
    </label>
  );
}

/** Tema e densidade: aplicados na hora e salvos por usuário no banco. */
export function PreferencesPanel({ theme: initialTheme, density: initialDensity }: { theme: Theme; density: Density }) {
  const router = useRouter();
  const [theme, setTheme] = useState(initialTheme);
  const [density, setDensity] = useState(initialDensity);

  async function persist(data: { theme?: Theme; density?: Density }) {
    const result = await updatePreferencesAction(data);
    if (!result.ok) toast.error(result.error.message);
    else router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-ink-2">Tema</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {THEMES.map((option) => (
            <OptionCard
              key={option.value}
              name="theme"
              checked={theme === option.value}
              icon={option.icon}
              label={option.label}
              onChange={() => {
                setTheme(option.value);
                applyTheme(option.value);
                void persist({ theme: option.value });
              }}
            />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-ink-2">Densidade</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {DENSITIES.map((option) => (
            <OptionCard
              key={option.value}
              name="density"
              checked={density === option.value}
              icon={option.icon}
              label={option.label}
              description={option.description}
              onChange={() => {
                setDensity(option.value);
                applyDensity(option.value);
                void persist({ density: option.value });
              }}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
