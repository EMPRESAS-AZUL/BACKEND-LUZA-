import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/core/auth/current-user";
import { scopedDb } from "@/core/database/tenant";
import { can, ownershipScope } from "@/core/permissions/access";
import { ownedWhere } from "@/features/crm/shared/scope";
import { formatCode } from "@/lib/format";
import { onlyDigits } from "@/lib/br-documents";

type SearchResult = {
  type: "lead" | "client" | "deal";
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
};

const LIMIT = 6;

/**
 * Busca global de registros (Ctrl+K do frontend). Respeita permissões e escopo de
 * propriedade; nunca retorna registros excluídos.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Autenticação necessária." } }, { status: 401 });
  }

  // Somente registros da empresa do usuário.
  const db = scopedDb(user);
  const term = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (term.length < 2) return NextResponse.json({ results: [] });

  const digits = onlyDigits(term);
  const codeMatch = /^(?:[a-z]{2}-?)?0*(\d{1,9})$/i.exec(term);
  const number = codeMatch?.[1] ? Number(codeMatch[1]) : null;
  const text = { contains: term, mode: "insensitive" as const };

  const [leads, clients, deals] = await Promise.all([
    can(user, "leads:read")
      ? db.lead.findMany({
          where: {
            deletedAt: null,
            ...ownedWhere(ownershipScope(user, "leads")),
            AND: [
              {
                OR: [
                  { name: text },
                  { companyName: text },
                  { email: text },
                  ...(digits.length >= 4 ? [{ document: { contains: digits } }, { phone: { contains: digits } }] : []),
                  ...(number !== null ? [{ number }] : []),
                ],
              },
            ],
          },
          orderBy: { receivedAt: "desc" },
          take: LIMIT,
          select: { id: true, number: true, name: true, companyName: true },
        })
      : [],
    can(user, "clients:read")
      ? db.client.findMany({
          where: {
            deletedAt: null,
            OR: [
              { name: text },
              { tradeName: text },
              { email: text },
              ...(digits.length >= 4 ? [{ document: { contains: digits } }] : []),
              ...(number !== null ? [{ number }] : []),
            ],
          },
          orderBy: { name: "asc" },
          take: LIMIT,
          select: { id: true, number: true, name: true, tradeName: true },
        })
      : [],
    can(user, "deals:read")
      ? db.deal.findMany({
          where: {
            deletedAt: null,
            ...ownedWhere(ownershipScope(user, "deals")),
            AND: [
              {
                OR: [
                  { title: text },
                  { client: { name: text } },
                  { lead: { name: text } },
                  ...(number !== null ? [{ number }] : []),
                ],
              },
            ],
          },
          orderBy: { updatedAt: "desc" },
          take: LIMIT,
          select: {
            id: true,
            number: true,
            title: true,
            client: { select: { name: true } },
            lead: { select: { name: true } },
          },
        })
      : [],
  ]);

  const results: SearchResult[] = [
    ...leads.map((lead) => ({
      type: "lead" as const,
      id: lead.id,
      title: lead.name,
      subtitle: [formatCode("LD", lead.number), lead.companyName].filter(Boolean).join(" · "),
      href: `/crm/leads/${lead.id}`,
    })),
    ...clients.map((client) => ({
      type: "client" as const,
      id: client.id,
      title: client.tradeName ?? client.name,
      subtitle: [formatCode("CL", client.number), client.tradeName ? client.name : null].filter(Boolean).join(" · "),
      href: `/crm/clientes/${client.id}`,
    })),
    ...deals.map((deal) => ({
      type: "deal" as const,
      id: deal.id,
      title: deal.title,
      subtitle: [formatCode("OP", deal.number), deal.client?.name ?? deal.lead?.name].filter(Boolean).join(" · "),
      href: `/crm/oportunidades/${deal.id}`,
    })),
  ];

  return NextResponse.json({ results }, { headers: { "Cache-Control": "no-store" } });
}
