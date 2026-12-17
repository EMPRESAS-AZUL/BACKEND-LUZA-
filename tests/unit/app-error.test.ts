import { describe, expect, it } from "vitest";
import { errors } from "@/core/errors/app-error";

describe("errors.notFound", () => {
  it("concorda com entidade masculina por padrão", () => {
    expect(errors.notFound("Chamado").message).toBe("Chamado não encontrado.");
    expect(errors.notFound().message).toBe("Registro não encontrado.");
  });

  it("concorda com entidade feminina", () => {
    expect(errors.notFound("Função", true).message).toBe("Função não encontrada.");
    expect(errors.notFound("Empresa cliente", true).code).toBe("NOT_FOUND");
  });
});
