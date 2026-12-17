import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setOrganizationAgentWhatsapp } from "@/features/org-agents/service";

const bodySchema = z.object({ enabled: z.boolean() });

/** Liga ou desliga a agente no canal de WhatsApp da empresa. Corpo: `{ enabled }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/org-agents/[id]/whatsapp">) {
  return apiHandler(async () => {
    const { enabled } = bodySchema.parse(await readJson(request));
    await setOrganizationAgentWhatsapp(await requireApiUser(), routeId((await ctx.params).id), enabled);
    return null;
  });
}
