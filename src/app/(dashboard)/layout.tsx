import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/core/auth/current-user";
import { db } from "@/core/database/client";

/** Área autenticada: valida a sessão no servidor e monta o shell da aplicação. */
export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  // Primeiro acesso: troca da senha provisória e, nas empresas clientes, o quiz (uma única vez).
  if (user.mustChangePassword || (user.organization.kind === "CUSTOMER" && !user.organization.onboardingCompletedAt)) {
    redirect("/boas-vindas");
  }
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        jobTitle: user.jobTitle,
        roleNames: user.roles.map((role) => role.name),
        permissions: user.permissions,
        isSuperAdmin: user.isSuperAdmin,
        preferences: user.preferences,
        organizationName: user.organization.tradeName ?? user.organization.name,
      }}
      unreadNotifications={unread}
    >
      {children}
    </AppShell>
  );
}
