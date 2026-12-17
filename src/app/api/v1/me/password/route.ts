import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { changeOwnPassword } from "@/features/team/service";

/**
 * Troca a própria senha e encerra as demais sessões. Responde também no primeiro acesso,
 * quando a troca da senha provisória é obrigatória.
 */
export async function POST(request: Request) {
  return apiHandler(async () => {
    await changeOwnPassword(await requireApiUser({ allowPendingOnboarding: true }), await readJson(request));
    return null;
  });
}
