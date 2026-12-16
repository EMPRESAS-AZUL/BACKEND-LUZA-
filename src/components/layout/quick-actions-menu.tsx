"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { can } from "@/core/permissions/access";
import { QUICK_ACTIONS } from "@/navigation/quick-actions";
import { useShellUser } from "./shell-context";

export function QuickActionsMenu() {
  const user = useShellUser();
  const actions = QUICK_ACTIONS.filter((action) => can(user, action.permission));
  if (actions.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="primary" size="sm" aria-label="Ações rápidas" className="max-sm:size-control-sm max-sm:px-0">
          <Plus />
          <span className="hidden sm:inline">Novo</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuLabel>Criar</DropdownMenuLabel>
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <DropdownMenuItem key={action.id} asChild>
              <Link href={action.href}>
                <Icon /> {action.label}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
