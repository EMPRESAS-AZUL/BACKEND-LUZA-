"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import { CATALOG_KINDS } from "./schemas";
import {
  createCatalogItem,
  createStage,
  deleteCatalogItem,
  deleteStage,
  moveStage,
  updateCatalogItem,
  updateCompanyProfile,
  updateStage,
} from "./service";

const id = z.uuid();
const kind = z.enum(CATALOG_KINDS);
const CRM_SETTINGS_PATH = "/configuracoes/crm";

function revalidateCrm() {
  revalidatePath(CRM_SETTINGS_PATH);
  // Etapas e catálogos aparecem no pipeline, nos formulários do CRM e no painel inicial.
  revalidatePath("/", "layout");
}

export async function updateCompanyProfileAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateCompanyProfile(await requireUser(), input);
      revalidatePath("/configuracoes/empresa");
      return null;
    },
    { successMessage: "Dados da empresa salvos." },
  );
}

export async function createCatalogItemAction(catalog: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const created = await createCatalogItem(await requireUser(), kind.parse(catalog), input);
      revalidateCrm();
      return created;
    },
    { successMessage: "Item criado." },
  );
}

export async function updateCatalogItemAction(catalog: string, itemId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateCatalogItem(await requireUser(), kind.parse(catalog), id.parse(itemId), input);
      revalidateCrm();
      return null;
    },
    { successMessage: "Alterações salvas." },
  );
}

export async function deleteCatalogItemAction(catalog: string, itemId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteCatalogItem(await requireUser(), kind.parse(catalog), id.parse(itemId));
      revalidateCrm();
      return null;
    },
    { successMessage: "Item excluído." },
  );
}

export async function createStageAction(pipelineId: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const created = await createStage(await requireUser(), id.parse(pipelineId), input);
      revalidateCrm();
      return created;
    },
    { successMessage: "Etapa criada." },
  );
}

export async function updateStageAction(stageId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateStage(await requireUser(), id.parse(stageId), input);
      revalidateCrm();
      return null;
    },
    { successMessage: "Etapa atualizada." },
  );
}

export async function moveStageAction(stageId: string, direction: "up" | "down"): Promise<ActionResult<null>> {
  return runAction(async () => {
    await moveStage(await requireUser(), id.parse(stageId), z.enum(["up", "down"]).parse(direction));
    revalidateCrm();
    return null;
  });
}

export async function deleteStageAction(stageId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteStage(await requireUser(), id.parse(stageId));
      revalidateCrm();
      return null;
    },
    { successMessage: "Etapa excluída." },
  );
}
