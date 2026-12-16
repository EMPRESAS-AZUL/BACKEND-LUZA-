import { NextResponse } from "next/server";
import { db } from "@/core/database/client";

/**
 * Verificação de saúde (pública). Não expõe versões, configurações nem detalhes de erro.
 */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { status: "degraded", database: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
