"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { completeOnboarding, saveOnboardingStep } from "./service";

export async function saveOnboardingStepAction(stepId: string, input: unknown): Promise<ActionResult<{ nextStep: number }>> {
  return runAction(async () => saveOnboardingStep(await requireUser(), stepId, input));
}

export async function completeOnboardingAction(): Promise<ActionResult<{ knowledgeEntries: number; agentsUpdated: number }>> {
  return runAction(async () => {
    const result = await completeOnboarding(await requireUser());
    revalidatePath("/", "layout");
    return result;
  });
}
