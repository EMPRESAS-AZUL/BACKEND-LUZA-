import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "./password-policy";

/** Validação do formulário de login (isomórfica). */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Informe seu e-mail.")
    .max(254, "E-mail muito longo.")
    .pipe(z.email("Informe um e-mail válido.")),
  password: z.string().min(1, "Informe sua senha.").max(PASSWORD_MAX_LENGTH, "Senha muito longa."),
});

export type LoginInput = z.infer<typeof loginSchema>;
