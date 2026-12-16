import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/core/auth/current-user";
import { db } from "@/core/database/client";

/** Área autenticada: valida a sessão no servidor e monta o shell da aplicação. */
export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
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
      }}
      unreadNotifications={unread}
    >
      {children}
    </AppShell>
  );
}
