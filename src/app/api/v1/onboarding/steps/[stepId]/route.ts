import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { saveOnboardingStep } from "@/features/onboarding/service";

/** Salva as respostas de um passo do quiz (rascunho; pode ser repetido). */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/onboarding/steps/[stepId]">) {
  return apiHandler(async () =>
    saveOnboardingStep(await requireApiUser({ allowPendingOnboarding: true }), (await ctx.params).stepId, await readJson(request)),
  );
}
