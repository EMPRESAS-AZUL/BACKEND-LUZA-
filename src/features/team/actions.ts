"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/core/auth/current-user";
import type { ActionResult } from "@/core/errors/action-result";
import { runAction } from "@/core/errors/run-action";
import {
  changeOwnPassword,
  createRole,
  createUser,
  deleteRole,
  resetUserPassword,
  revokeSessionsOf,
  setUserStatus,
  updateRole,
  updateUser,
} from "./service";

const id = z.uuid();

export async function createUserAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const user = await createUser(await requireUser(), input);
      revalidatePath("/equipe/usuarios");
      return user;
    },
    { successMessage: "Usuário criado." },
  );
}

export async function updateUserAction(userId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateUser(await requireUser(), id.parse(userId), input);
      revalidatePath("/equipe/usuarios");
      return null;
    },
    { successMessage: "Alterações salvas." },
  );
}

export async function setUserStatusAction(userId: string, status: "ACTIVE" | "INACTIVE"): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await setUserStatus(await requireUser(), id.parse(userId), z.enum(["ACTIVE", "INACTIVE"]).parse(status));
      revalidatePath("/equipe/usuarios");
      return null;
    },
    { successMessage: status === "ACTIVE" ? "Usuário reativado." : "Usuário desativado e sessões encerradas." },
  );
}

export async function resetUserPasswordAction(userId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await resetUserPassword(await requireUser(), id.parse(userId), input);
      return null;
    },
    { successMessage: "Senha redefinida. As sessões do usuário foram encerradas." },
  );
}

export async function revokeUserSessionsAction(userId: string): Promise<ActionResult<number>> {
  return runAction(async () => {
    const actor = await requireUser();
    const targetId = id.parse(userId);
    const count = await revokeSessionsOf(actor, targetId, targetId === actor.id ? { exceptSessionId: actor.sessionId } : {});
    revalidatePath(`/equipe/usuarios/${targetId}`);
    revalidatePath("/configuracoes/preferencias");
    return count;
  });
}

export async function changeOwnPasswordAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await changeOwnPassword(await requireUser(), input);
      return null;
    },
    { successMessage: "Senha alterada. As demais sessões foram encerradas." },
  );
}

export async function createRoleAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    async () => {
      const role = await createRole(await requireUser(), input);
      revalidatePath("/equipe/funcoes");
      return role;
    },
    { successMessage: "Função criada." },
  );
}

export async function updateRoleAction(roleId: string, input: unknown): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await updateRole(await requireUser(), id.parse(roleId), input);
      revalidatePath("/equipe/funcoes");
      return null;
    },
    { successMessage: "Permissões atualizadas. Elas valem a partir da próxima requisição de cada usuário." },
  );
}

export async function deleteRoleAction(roleId: string): Promise<ActionResult<null>> {
  return runAction(
    async () => {
      await deleteRole(await requireUser(), id.parse(roleId));
      revalidatePath("/equipe/funcoes");
      return null;
    },
    { successMessage: "Função excluída." },
  );
}
