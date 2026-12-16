"use server";

import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { db } from "@/core/database/client";

const preferencesSchema = z
  .object({
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
    density: z.enum(["COMFORTABLE", "COMPACT"]),
    navCollapsed: z.boolean(),
  })
  .partial();

/** Salva preferências de interface do usuário autenticado (tema, densidade, painel). */
export async function updatePreferencesAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(async () => {
    const user = await requireUser();
    const data = preferencesSchema.parse(input);
    await db.userPreference.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    });
    return null;
  });
}
