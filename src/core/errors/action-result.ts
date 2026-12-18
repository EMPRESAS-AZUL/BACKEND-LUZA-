import type { AppErrorCode, FieldErrors } from "./app-error";

/**
 * Erro devolvido pela API em `{ ok: false, error }`.
 * Serializável e seguro para ser exibido pelo frontend.
 */
export type ActionError = {
  code: AppErrorCode;
  message: string;
  fieldErrors?: FieldErrors;
};
