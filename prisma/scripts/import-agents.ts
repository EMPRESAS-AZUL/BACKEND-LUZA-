/**
 * Importa (sincroniza) o catálogo de agentes a partir do cofre cerebro-obsidian.
 *
 *   npm run agents:import                 # usa AGENTS_VAULT_PATH do .env
 *   npm run agents:import -- C:/caminho   # pasta do cofre informada na hora
 *
 * Só lê o cofre. Idempotente: rodar de novo sem mudanças no cofre não cria versões.
 */
import "dotenv/config";
import { getPrismaClient } from "@/core/database/client";
import { syncAgentsFromVault } from "@/features/agents/service";

async function main() {
  const vaultPath = process.argv[2]?.trim() || undefined;
  const result = await syncAgentsFromVault("system", { vaultPath });
  console.info("LuzIA — catálogo de agentes sincronizado");
  console.info(`  • commit do cofre: ${result.commit ?? "não identificado (pasta sem Git)"}`);
  console.info(`  • novas: ${result.created} · alteradas: ${result.updated} · sem mudança: ${result.unchanged} · fora do cofre: ${result.removed}`);
}

main()
  .catch((error: unknown) => {
    console.error(`Falha na importação: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPrismaClient().$disconnect();
  });
