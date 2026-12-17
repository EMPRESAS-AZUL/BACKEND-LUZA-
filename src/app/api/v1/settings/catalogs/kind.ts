import { errors } from "@/core/errors/app-error";
import { CATALOG_KINDS, type CatalogKind } from "@/features/settings/schemas";

/** Catálogo da rota; nome desconhecido responde 404. */
export function catalogKind(value: string): CatalogKind {
  if (!(CATALOG_KINDS as readonly string[]).includes(value)) throw errors.notFound("Catálogo");
  return value as CatalogKind;
}
