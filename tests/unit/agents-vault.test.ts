import { describe, expect, it } from "vitest";
import {
  VaultFormatError,
  buildAgentCatalog,
  fichaFromLink,
  listFichaPaths,
  mapCompany,
  mapStatus,
  parseActiveRules,
  parseFirstTable,
  parseFrontmatter,
  parseHandoffs,
  parseWikiLink,
  splitTableRow,
} from "@/features/agents/vault-parser";

// Recorte no mesmo formato do cofre real (agentes/README.md e mapa-oficial-dos-agentes.md).
const README = [
  "---",
  "tipo: indice",
  "---",
  "# Agentes",
  "",
  "| Agente | Área | Empresa | Dono humano | Situação | Ficha | Regras |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  "| Jaqueline | Geral | Ambas | Allan | Ativa | [[agentes/jaqueline-geral/jaqueline\\|ficha]] | [[agentes/jaqueline-geral/regras\\|22 ativas]] |",
  "| Carla | Crédito | Crédito 360 | Allan | Ativa | [[agentes/carla-credito360/carla\\|ficha]] | [[agentes/carla-credito360/regras\\|26 ativas]] |",
  "| Gustavo | COO | Crédito 360 | A definir | Só regra; sem número | [[agentes/regras-comuns\\|regras comuns]] | 1 ativa |",
  "",
  "Texto depois da tabela.",
].join("\r\n");

const MAP = [
  "# Mapa oficial",
  "",
  "| Agente | Setor | Cabeçalho da mensagem | Onde atua | O que faz | Dono humano | Situação |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  "| **Jaqueline** | Geral, acima de todas | *Jaqueline - Agente Geral* | Privado do Allan | Ponte com o Allan | Allan | Ativa |",
  "| **Carla** | Crédito 360 (parceiros) | *Carla - Analista de Crédito* | Grupos [C360] | Analista de crédito | Allan | Ativa |",
  "| **Gustavo** | COO dos parceiros | a definir | Sem número | CS e SaaS | A definir | Só regra |",
  "",
  "## Quem passa para quem",
  "- Parceiro da Crédito 360 (proposta, rota): **Carla**.",
  "- Lead e SDR: **Celeste**. Desempenho do comercial: **Pedro**.",
  "- Cliente sem resposta: gerente de carteira.",
  "- Decisão, dinheiro ou sem dono: **Jaqueline**, que leva ao Allan.",
  "",
  "## Pendências",
  "- Não é encaminhamento: **Carla**.",
].join("\n");

const FICHAS = {
  "agentes/jaqueline-geral/jaqueline.md": "---\ntipo: agente\natualizado: 2026-12-10\n---\n# Jaqueline",
  "agentes/carla-credito360/carla.md": "---\ntipo: agente\natualizado: data inválida\n---\n# Carla",
};

describe("markdown do cofre", () => {
  it("divide células respeitando o \\| dos links do Obsidian", () => {
    expect(splitTableRow("| a | [[x/y\\|rótulo]] | c |")).toEqual(["a", "[[x/y|rótulo]]", "c"]);
  });

  it("lê a tabela pelo cabeçalho e para na primeira linha fora dela", () => {
    const table = parseFirstTable(README, "Agente");
    expect(table?.rows).toHaveLength(3);
    expect(table?.rows[0]?.["Empresa"]).toBe("Ambas");
    expect(parseFirstTable(README, "Inexistente")).toBeNull();
  });

  it("lê links, frontmatter e contagem de regras", () => {
    expect(parseWikiLink("[[agentes/tati-ti/tati|ficha]]")).toEqual({ target: "agentes/tati-ti/tati", alias: "ficha" });
    expect(parseFrontmatter("---\r\ntipo: agente\r\natualizado: 2026-12-16\r\n---\r\n")).toEqual({ tipo: "agente", atualizado: "2026-12-16" });
    expect(parseActiveRules("[[agentes/luzia-conformidade/regras|40 ativas]]")).toBe(40);
    expect(parseActiveRules("1 ativa")).toBe(1);
    expect(parseActiveRules("—")).toBeNull();
  });

  it("só aceita fichas dentro de agentes/<pasta>/ e recusa caminhos com ..", () => {
    expect(fichaFromLink("[[agentes/jaqueline-geral/jaqueline|ficha]]")).toEqual({
      slug: "jaqueline-geral",
      sourcePath: "agentes/jaqueline-geral/jaqueline.md",
    });
    expect(fichaFromLink("[[agentes/regras-comuns|regras]]")).toBeNull();
    expect(fichaFromLink("[[agentes/../pessoal/segredo|x]]")).toBeNull();
    expect(fichaFromLink("[[pessoal/perfil-allan|x]]")).toBeNull();
  });
});

describe("normalização", () => {
  it("classifica a situação escrita no cofre", () => {
    expect(mapStatus("Ativa")).toBe("ACTIVE");
    expect(mapStatus("Ativo, sem rotina")).toBe("ACTIVE");
    expect(mapStatus("Ativa; criação de grupos pausada até 17/12")).toBe("ACTIVE");
    expect(mapStatus("Ligada, configuração pendente")).toBe("SETUP_PENDING");
    expect(mapStatus("Só regra")).toBe("RULES_ONLY");
    expect(mapStatus("Descontinuada")).toBe("DISCONTINUED");
    expect(mapStatus("algo novo")).toBe("UNKNOWN");
    expect(mapStatus(undefined)).toBe("UNKNOWN");
  });

  it("reconhece as empresas", () => {
    expect(mapCompany("Ambas")).toBe("BOTH");
    expect(mapCompany("Azul360")).toBe("AZUL360");
    expect(mapCompany("Crédito 360")).toBe("CREDITO360");
    expect(mapCompany("Outra")).toBeNull();
  });

  it("lê \"Quem passa para quem\" só da própria seção e só com agente em negrito", () => {
    const handoffs = parseHandoffs(MAP);
    expect(handoffs.get("carla")).toEqual(["Parceiro da Crédito 360 (proposta, rota)"]);
    expect(handoffs.get("pedro")).toEqual(["Desempenho do comercial"]);
    expect(handoffs.get("jaqueline")).toEqual(["Decisão, dinheiro ou sem dono"]);
  });
});

describe("catálogo", () => {
  it("junta mapa oficial, README e fichas sem inventar campos", () => {
    const agents = buildAgentCatalog({ readme: README, map: MAP, fichas: FICHAS });
    expect(agents.map((agent) => agent.slug)).toEqual(["jaqueline-geral", "carla-credito360", "gustavo"]);

    const [jaqueline, carla, gustavo] = agents;
    expect(jaqueline).toMatchObject({
      name: "Jaqueline",
      area: "Geral, acima de todas",
      company: "BOTH",
      headerLine: "Jaqueline - Agente Geral",
      status: "ACTIVE",
      activeRules: 22,
      sourcePath: "agentes/jaqueline-geral/jaqueline.md",
      sourceUpdatedAt: "2026-12-10",
    });
    // Data inválida na ficha não vira data.
    expect(carla?.sourceUpdatedAt).toBeNull();
    // Agente sem ficha própria: sem caminho, slug pelo nome, situação do mapa.
    expect(gustavo).toMatchObject({ sourcePath: null, status: "RULES_ONLY", statusNote: "Só regra", activeRules: 1, handoffs: [] });
  });

  it("lista só as fichas citadas no README", () => {
    expect(listFichaPaths(README)).toEqual(["agentes/jaqueline-geral/jaqueline.md", "agentes/carla-credito360/carla.md"]);
  });

  it("falha de forma explícita quando o formato do cofre muda", () => {
    expect(() => buildAgentCatalog({ readme: "# vazio", map: "# vazio", fichas: {} })).toThrow(VaultFormatError);
  });
});
