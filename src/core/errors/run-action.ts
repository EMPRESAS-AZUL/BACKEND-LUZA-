import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { isAppError } from "./app-error";
import type { ActionError } from "./action-result";

/**
 * Converte qualquer erro em um `ActionError` seguro para o cliente (usado por `apiHandler`).
 * Erros inesperados são registrados no servidor e retornados com mensagem genérica.
 */
export function toActionError(error: unknown): ActionError {
  if (isAppError(error)) {
    return { code: error.code, message: error.message, fieldErrors: error.fieldErrors };
  }

  if (error instanceof z.ZodError) {
    const flattened = z.flattenError(error);
    return {
      code: "VALIDATION",
      message: "Verifique os campos destacados.",
      fieldErrors: flattened.fieldErrors as Record<string, string[]>,
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return { code: "CONFLICT", message: "Já existe um registro com estes dados." };
      case "P2003":
        return {
          code: "BUSINESS_RULE",
          message: "Operação não permitida: o registro está vinculado a outros dados.",
        };
      case "P2025":
        return { code: "NOT_FOUND", message: "Registro não encontrado." };
      default:
        break;
    }
  }

  console.error("[luzia] erro inesperado", error);
  return {
    code: "INTERNAL",
    message: "Não foi possível concluir a operação. Tente novamente ou contate o suporte.",
  };
}
