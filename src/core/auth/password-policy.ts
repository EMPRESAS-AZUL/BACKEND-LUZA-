import { z } from "zod";

/**
 * Política de senha (isomórfica: validação no formulário e no servidor).
 * Baseada nas recomendações do NIST SP 800-63B: comprimento mínimo relevante,
 * sem regras de composição excessivas e bloqueio de senhas triviais.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const TRIVIAL_PASSWORDS = new Set([
  "1234567890",
  "12345678910",
  "0123456789",
  "senha12345",
  "password123",
  "qwerty12345",
  "luzia12345",
  "admin12345",
]);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  .max(PASSWORD_MAX_LENGTH, `A senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`)
  .refine((value) => /[A-Za-zÀ-ÿ]/.test(value) && /\d/.test(value), "A senha deve conter letras e números.")
  .refine((value) => !TRIVIAL_PASSWORDS.has(value.toLowerCase()), "Esta senha é muito comum. Escolha outra.")
  .refine((value) => !/^(.)\1+$/.test(value), "A senha não pode repetir um único caractere.");
