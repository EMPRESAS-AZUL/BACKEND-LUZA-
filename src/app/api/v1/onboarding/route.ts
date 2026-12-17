import { apiHandler, requireApiUser } from "@/core/api/route";
import { assertCan } from "@/core/permissions/access";
import { QUIZ_STEPS } from "@/features/onboarding/quiz";
import { getOnboardingState } from "@/features/onboarding/service";

/** Estado do quiz de primeiro acesso (respostas salvas e passo atual). Responde durante o primeiro acesso. */
export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser({ allowPendingOnboarding: true });
    assertCan(user, "onboarding:complete");
    const state = await getOnboardingState(user);
    return { ...state, totalSteps: QUIZ_STEPS.length };
  });
}
