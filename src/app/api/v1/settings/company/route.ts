import { apiHandler, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { getCompanyProfile } from "@/features/settings/queries";
import { updateCompanyProfile } from "@/features/settings/service";

/** Perfil da empresa (dados cadastrais), com quem alterou por último. */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("settings:read");
    return getCompanyProfile();
  });
}

export async function PATCH(request: Request) {
  return apiHandler(async () => {
    await updateCompanyProfile(await requireApiUser(), await readJson(request));
    return null;
  });
}
