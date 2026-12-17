import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { TICKET_STATUS_VALUES } from "@/features/support/labels";
import { listTickets } from "@/features/support/queries";
import { createTicket } from "@/features/support/service";
import { enumParam, pageParam, stringParam } from "@/lib/search-params";

const FILTERS = ["abertos", ...TICKET_STATUS_VALUES] as const;

/**
 * Chamados visíveis ao usuário (equipe Azul vê todas as empresas). Filtros: status (`abertos`,
 * um status ou `todos`; padrão `abertos`), q, page. A resposta diz se o usuário é da equipe (`staff`).
 */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("support:read");
    const params = queryOf(request);
    const status = enumParam(params, "status", FILTERS) ?? (params.status === "todos" ? undefined : "abertos");
    return listTickets(user, { status, q: stringParam(params, "q"), page: pageParam(params, "page") });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createTicket(await requireApiUser(), await readJson(request)), { status: 201 });
}
