import { apiHandler, requireApiUser } from "@/core/api/route";
import { listActiveSessions } from "@/features/team/queries";
import { revokeSessionsOf } from "@/features/team/service";

/** Sessões ativas do próprio usuário; `current` marca a desta requisição. */
export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const sessions = await listActiveSessions(user.id);
    return sessions.map((session) => ({ ...session, current: session.id === user.sessionId }));
  });
}

/** Encerra as outras sessões do próprio usuário. Devolve quantas foram encerradas. */
export async function DELETE() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    return revokeSessionsOf(user, user.id, { exceptSessionId: user.sessionId });
  });
}
