import { apiHandler, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { MAX_KNOWLEDGE_ENTRIES, listKnowledge, saveKnowledgeEntry } from "@/features/knowledge/service";

/** Base de conhecimento da empresa, com o limite de entradas. */
export async function GET() {
  return apiHandler(async () => {
    const entries = await listKnowledge(await requireApiPermission("knowledge:manage"));
    return { entries, max: MAX_KNOWLEDGE_ENTRIES };
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => saveKnowledgeEntry(await requireApiUser(), null, await readJson(request)), { status: 201 });
}
