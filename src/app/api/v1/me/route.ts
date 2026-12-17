import { apiHandler, isOnboardingPending, requireApiUser } from "@/core/api/route";
import { db } from "@/core/database/client";

/**
 * Usuário da sessão, com permissões efetivas, empresa e preferências — tudo o que o
 * shell do frontend precisa. Responde mesmo durante o primeiro acesso, para o frontend
 * saber que deve levar o usuário às boas-vindas.
 */
export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser({ allowPendingOnboarding: true });
    const unreadNotifications = await db.notification.count({ where: { userId: user.id, readAt: null } });
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      jobTitle: user.jobTitle,
      roles: user.roles,
      permissions: user.permissions,
      isSuperAdmin: user.isSuperAdmin,
      organization: user.organization,
      preferences: user.preferences,
      mustChangePassword: user.mustChangePassword,
      onboardingPending: isOnboardingPending(user),
      unreadNotifications,
    };
  });
}
