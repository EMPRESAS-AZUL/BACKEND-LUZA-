import { prepareTestDatabase } from "../support/test-database";

/** Executado uma vez antes dos testes de integração: banco de teste limpo, migrado e com seed. */
export default async function setup(): Promise<void> {
  await prepareTestDatabase();
}
