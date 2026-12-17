/**
 * Erros de domínio da aplicação.
 * Mensagens são escritas para o usuário final (pt-BR) e nunca expõem detalhes internos.
 */
export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "BUSINESS_RULE"
  | "RATE_LIMITED"
  | "INTERNAL";

export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly fieldErrors?: FieldErrors;

  constructor(code: AppErrorCode, message: string, fieldErrors?: FieldErrors) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export const HTTP_STATUS_BY_CODE: Record<AppErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  BUSINESS_RULE: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export const errors = {
  unauthenticated: () => new AppError("UNAUTHENTICATED", "Sua sessão expirou. Entre novamente."),
  forbidden: (message = "Você não tem permissão para realizar esta operação.") =>
    new AppError("FORBIDDEN", message),
  /** `feminine` concorda o particípio com a entidade (ex.: "Função não encontrada."). */
  notFound: (entity = "Registro", feminine = false) => new AppError("NOT_FOUND", `${entity} não ${feminine ? "encontrada" : "encontrado"}.`),
  validation: (fieldErrors: FieldErrors, message = "Verifique os campos destacados.") =>
    new AppError("VALIDATION", message, fieldErrors),
  conflict: (message: string, fieldErrors?: FieldErrors) => new AppError("CONFLICT", message, fieldErrors),
  businessRule: (message: string) => new AppError("BUSINESS_RULE", message),
  rateLimited: (message = "Muitas tentativas. Aguarde alguns minutos e tente novamente.") =>
    new AppError("RATE_LIMITED", message),
};

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
