import { z } from "zod";
import { passwordSchema } from "@/core/auth/password-policy";
import { optionalPhone, optionalText, optionalUuid, requiredText } from "@/lib/validation";

const roleIds = z.array(z.uuid()).min(1, "Selecione ao menos uma função.").max(20);

const userBase = {
  name: requiredText(160),
  email: z.string().trim().max(254).pipe(z.email("E-mail inválido.")),
  jobTitle: optionalText(120),
  phone: optionalPhone,
  departmentId: optionalUuid,
  roleIds,
};

export const userCreateSchema = z
  .object({
    ...userBase,
    password: passwordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "As senhas não conferem.",
  });

export const userUpdateSchema = z.object(userBase);

export const passwordResetSchema = z
  .object({ password: passwordSchema, passwordConfirmation: z.string() })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "As senhas não conferem.",
  });

export const ownPasswordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual."),
    password: passwordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "As senhas não conferem.",
  })
  .refine((data) => data.password !== data.currentPassword, {
    path: ["password"],
    message: "A nova senha deve ser diferente da atual.",
  });

export const roleSchema = z.object({
  name: requiredText(120),
  description: optionalText(500),
  permissions: z.array(z.string().max(100)).max(200),
});

export type UserCreateInput = z.input<typeof userCreateSchema>;
export type UserUpdateInput = z.input<typeof userUpdateSchema>;
export type PasswordResetInput = z.input<typeof passwordResetSchema>;
export type OwnPasswordChangeInput = z.input<typeof ownPasswordChangeSchema>;
export type RoleInput = z.input<typeof roleSchema>;
