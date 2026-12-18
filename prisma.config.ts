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
    // DIRECT_URL (opcional) é usada pela CLI quando a aplicação conecta por um pooler
    // em modo transação (ex.: Supabase porta 6543), que não serve para migrations.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
