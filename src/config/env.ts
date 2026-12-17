import "server-only";
import { z } from "zod";

/**
 * Variáveis de ambiente validadas.
 * A leitura é preguiçosa (lazy): o processo de build não exige banco configurado,
 * mas qualquer acesso em tempo de execução com configuração inválida falha de forma explícita.
 */
const booleanFromString = z
  .enum(["true", "false", "1", "0"])
  .default("false")
  .transform((value) => value === "true" || value === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL não configurada")
    .refine((value) => /^postgres(ql)?:\/\//.test(value), "DATABASE_URL deve ser uma URL PostgreSQL"),
  APP_URL: z.url().default("http://localhost:3000"),
  APP_ENCRYPTION_KEY: z.string().optional(),
  SESSION_MAX_AGE_HOURS: z.coerce.number().int().min(1).max(720).default(12),
  SESSION_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().min(5).max(43_200).default(120),
  TRUST_PROXY: booleanFromString,
  /** Pasta local do cofre de conhecimento (cerebro-obsidian), lida só para o catálogo de agentes. */
  AGENTS_VAULT_PATH: z.string().trim().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | undefined;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Configuração de ambiente inválida:\n${issues}\nConsulte o arquivo .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

/** Usado apenas por testes para reavaliar o ambiente após alterações em process.env. */
export function resetEnvCache(): void {
  cached = undefined;
}
