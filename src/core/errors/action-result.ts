import type { AppErrorCode, FieldErrors } from "./app-error";

/**
 * Contrato de retorno das Server Actions.
 * Serializável e seguro para ser consumido por componentes cliente.
 */
export type ActionError = {
  code: AppErrorCode;
  message: string;
  fieldErrors?: FieldErrors;
};

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: ActionError };
