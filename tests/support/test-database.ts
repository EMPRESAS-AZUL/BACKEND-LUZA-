import { execFileSync } from "node:child_process";
import { delimiter, join } from "node:path";
import pg from "pg";

/**
 * Preparação do banco de TESTE (integração e E2E): aplica as migrations, limpa todas
 * as tabelas e roda o seed. Só aceita bancos cujo nome termina em "_test", para que um
 * TEST_DATABASE_URL mal configurado nunca apague dados de desenvolvimento.
 */

/** Credenciais do superadministrador criado no banco de teste descartável (não são segredos). */
export const TEST_ADMIN = {
  name: "Administrador de Teste",
  email: "admin@luzia.test",
  password: "Teste-Luzia-2026",
} as const;

// Vitest (ESM) e Playwright (CJS) carregam este arquivo; os scripts npm rodam na raiz do projeto.
const ROOT = process.cwd();

export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Defina TEST_DATABASE_URL (veja .env.example) para rodar testes de integração/E2E.");
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_test")) {
    throw new Error(`Recusado: o banco de teste deve terminar em "_test" (recebido "${name}").`);
  }
  return url;
}

function runPrisma(args: string[], env: NodeJS.ProcessEnv): void {
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", ...args], {
    cwd: ROOT,
    env,
    stdio: "pipe",
  });
}

export async function prepareTestDatabase(): Promise<void> {
  const url = getTestDatabaseUrl();
  const env = {
    ...process.env,
    // O seed roda via "tsx" (prisma.config.ts), instalado em node_modules/.bin.
    PATH: [join(ROOT, "node_modules", ".bin"), process.env.PATH].filter(Boolean).join(delimiter),
    DATABASE_URL: url,
    SEED_ADMIN_NAME: TEST_ADMIN.name,
    SEED_ADMIN_EMAIL: TEST_ADMIN.email,
    SEED_ADMIN_PASSWORD: TEST_ADMIN.password,
  };

  try {
    runPrisma(["migrate", "deploy"], env);
  } catch (error) {
    throw new Error(`Falha ao aplicar migrations no banco de teste: ${String((error as { stderr?: Buffer }).stderr ?? error)}`);
  }

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' and tablename <> '_prisma_migrations'",
    );
    if (rows.length > 0) {
      const tables = rows.map((row) => `"public"."${row.tablename}"`).join(", ");
      await client.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
    }
  } finally {
    await client.end();
  }

  try {
    runPrisma(["db", "seed"], env);
  } catch (error) {
    throw new Error(`Falha no seed do banco de teste: ${String((error as { stderr?: Buffer }).stderr ?? error)}`);
  }
}
