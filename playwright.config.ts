import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

/**
 * Testes ponta a ponta (fluxos principais) contra o build de produção (`next start`)
 * apontado para o banco de TESTE. O banco é limpo e recebe o seed em `tests/e2e/global-setup.ts`.
 *
 * Execute `npm run build` antes (ou defina E2E_BUILD=1 para compilar automaticamente).
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // Os testes compartilham o banco e seguem uma jornada encadeada.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `${process.env.E2E_BUILD === "1" ? "npm run build && " : ""}npx next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      APP_URL: BASE_URL,
      TRUST_PROXY: "false",
    },
  },
});
