import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { updateAiEditPolicy } from "@/features/credits/service";

/** Atualiza a regra de cobrança das edições de agentes (cota grátis e custos). */
export async function PUT(request: Request) {
  return apiHandler(async () => {
    await updateAiEditPolicy(await requireApiUser(), await readJson(request));
    return null;
  });
}
