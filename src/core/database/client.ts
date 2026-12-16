import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { getEnv } from "@/config/env";

/**
 * Cliente único do Prisma (singleton por processo).
 * A instância é criada sob demanda para que o build não exija conexão com o banco.
 */
const globalForPrisma = globalThis as unknown as { __luziaPrisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const env = getEnv();
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.__luziaPrisma) {
    globalForPrisma.__luziaPrisma = createPrismaClient();
  }
  return globalForPrisma.__luziaPrisma;
}

/**
 * Acesso ergonômico (`db.lead.findMany(...)`) ao cliente preguiçoso.
 */
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrismaClient();
    const value: unknown = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/** Cliente aceito por repositórios: o cliente raiz ou um cliente de transação. */
export type DbClient = PrismaClient | Prisma.TransactionClient;
