import { apiHandler, requireApiUser } from "@/core/api/route";
import { completeOnboarding } from "@/features/onboarding/service";

/** Conclui o quiz: gera a base de conhecimento e aplica os padrões às agentes. */
export async function POST() {
  return apiHandler(async () => completeOnboarding(await requireApiUser({ allowPendingOnboarding: true })));
}
