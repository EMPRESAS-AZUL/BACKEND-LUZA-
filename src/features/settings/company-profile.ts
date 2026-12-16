import "server-only";
import type { DbClient } from "@/core/database/client";
import type { CompanyProfile } from "./schemas";

export const COMPANY_PROFILE_SETTING_KEY = "company.profile";

const EMPTY_PROFILE: CompanyProfile = {
  name: "",
  legalName: null,
  document: null,
  email: null,
  phone: null,
  website: null,
};

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * Lê o perfil da empresa armazenado em `system_settings`. O valor é JSON livre no banco;
 * aqui ele é normalizado campo a campo, sem completar nada com valores inventados.
 */
export async function readCompanyProfile(client: DbClient): Promise<CompanyProfile> {
  const setting = await client.systemSetting.findUnique({ where: { key: COMPANY_PROFILE_SETTING_KEY } });
  const value = setting?.value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...EMPTY_PROFILE };
  const raw = value as Record<string, unknown>;
  return {
    name: typeof raw.name === "string" ? raw.name : "",
    legalName: asNullableString(raw.legalName),
    document: asNullableString(raw.document),
    email: asNullableString(raw.email),
    phone: asNullableString(raw.phone),
    website: asNullableString(raw.website),
  };
}
