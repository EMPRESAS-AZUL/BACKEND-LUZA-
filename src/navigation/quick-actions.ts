import { CalendarPlus, Building2, Target, UserPlus, type LucideIcon } from "lucide-react";
import type { PermissionKey } from "@/core/permissions/catalog";

export type QuickAction = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  permission: PermissionKey;
};

/** Atalhos de criação exibidos na topbar e na paleta de comandos (Ctrl+K). */
export const QUICK_ACTIONS: QuickAction[] = [
  { id: "new-lead", label: "Novo lead", href: "/crm/leads/novo", icon: UserPlus, permission: "leads:create" },
  { id: "new-client", label: "Novo cliente", href: "/crm/clientes/novo", icon: Building2, permission: "clients:create" },
  { id: "new-deal", label: "Nova oportunidade", href: "/crm/oportunidades/nova", icon: Target, permission: "deals:create" },
  { id: "new-activity", label: "Nova atividade", href: "/crm/atividades/nova", icon: CalendarPlus, permission: "activities:create" },
];
