import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { saveCreditPackage } from "@/features/credits/service";

export async function POST(request: Request) {
  return apiHandler(async () => saveCreditPackage(await requireApiUser(), null, await readJson(request)), { status: 201 });
}
