import { NextResponse } from "next/server";

/**
 * Raiz do servidor: identifica a API. Pública, sem dados nem versões.
 * As telas ficam no FRONTEND-LUZA, que chama esta API de servidor para servidor.
 */
export function GET() {
  return NextResponse.json(
    { service: "API LuzaIA", api: "/api/v1", health: "/api/health" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
