import { prepareTestDatabase } from "../support/test-database";

/** Banco de teste limpo, migrado e com seed antes da jornada E2E. */
export default async function globalSetup(): Promise<void> {
  await prepareTestDatabase();
}
