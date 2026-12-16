import "dotenv/config";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Testes automatizados.
 * - unit: funções puras (validação, documentos, criptografia, permissões…), sem banco.
 * - integration: serviços reais contra o banco de TESTE (TEST_DATABASE_URL), executados em série.
 * Os testes E2E ficam no Playwright (playwright.config.ts).
 */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      // "server-only" é resolvido pelo Next; fora dele, vira um módulo vazio.
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["tests/integration/global-setup.ts"],
          setupFiles: ["tests/integration/setup.ts"],
          // Compartilham um banco: um arquivo por vez.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
