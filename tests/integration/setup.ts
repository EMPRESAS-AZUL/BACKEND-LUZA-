import "dotenv/config";
import { afterAll } from "vitest";
import { getTestDatabaseUrl } from "../support/test-database";

// Os serviços usam o cliente Prisma global, que lê DATABASE_URL: aponta para o banco de teste
// antes de qualquer acesso (o cliente é criado sob demanda).
process.env.DATABASE_URL = getTestDatabaseUrl();

const { resetEnvCache } = await import("@/config/env");
resetEnvCache();

afterAll(async () => {
  const { getPrismaClient } = await import("@/core/database/client");
  await getPrismaClient().$disconnect();
});
