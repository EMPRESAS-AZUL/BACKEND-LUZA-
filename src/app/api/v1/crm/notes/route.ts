import { apiHandler, readJson, requireApiUser } from "@/core/api/route";
import { createNote } from "@/features/crm/activities/service";

export async function POST(request: Request) {
  return apiHandler(async () => createNote(await requireApiUser(), await readJson(request)), { status: 201 });
}
