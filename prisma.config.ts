import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Configuração da CLI do Prisma (Prisma 7).
 * A URL do banco vem exclusivamente de variáveis de ambiente.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --conditions=react-server --tsconfig tsconfig.json prisma/seed/index.ts",
  },
  datasource: {
    // `prisma generate` não precisa de conexão; os demais comandos exigem DATABASE_URL.
    url: process.env.DATABASE_URL ?? "",
  },
});
