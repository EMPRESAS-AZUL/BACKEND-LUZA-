import { z } from "zod";
import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { db } from "@/core/database/client";

const preferencesSchema = z
  .object({
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
    density: z.enum(["COMFORTABLE", "COMPACT"]),
    navCollapsed: z.boolean(),
  })
  .partial();

/** Preferências de interface do próprio usuário (tema, densidade, painel recolhido). */
export async function PATCH(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiUser({ allowPendingOnboarding: true });
    const data = preferencesSchema.parse(await readJson(request));
    await db.userPreference.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    });
    return null;
  });
}
