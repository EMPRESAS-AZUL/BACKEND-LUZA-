/**
 * Leitura do cofre de conhecimento (cerebro-obsidian) para o catálogo de agentes.
 *
 * Funções puras: recebem o texto dos arquivos e devolvem registros normalizados.
 * Fontes, em ordem de precedência (como define o próprio cofre):
 * 1. `agentes/mapa-oficial-dos-agentes.md`: "fonte única sobre quem é quem"
 *    (setor, cabeçalho, onde atua, o que faz, dono humano, situação) e "Quem passa para quem".
 * 2. `agentes/README.md`: empresa, caminho da ficha e número de regras ativas.
 * 3. Cabeçalho (frontmatter) de cada ficha: data de atualização.
 *
 * O texto das regras NÃO é lido: as regras citam clientes em casos reais (LGPD).
 * Nada é inventado: campo ausente no cofre fica nulo.
 */

export const VAULT_AGENTS_DIR = "agentes";
export const VAULT_README_PATH = `${VAULT_AGENTS_DIR}/README.md`;
export const VAULT_MAP_PATH = `${VAULT_AGENTS_DIR}/mapa-oficial-dos-agentes.md`;

export type VaultAgentStatus = "ACTIVE" | "SETUP_PENDING" | "RULES_ONLY" | "DISCONTINUED" | "UNKNOWN";
export type VaultAgentCompany = "AZUL360" | "CREDITO360" | "BOTH";

export type VaultAgentRecord = {
  slug: string;
  name: string;
  area: string;
  company: VaultAgentCompany | null;
  headerLine: string | null;
  whereActs: string | null;
  summary: string | null;
  humanOwner: string | null;
  status: VaultAgentStatus;
  statusNote: string | null;
  activeRules: number | null;
  handoffs: string[];
  sourcePath: string | null;
  /** Data "atualizado" da ficha, no formato AAAA-MM-DD. */
  sourceUpdatedAt: string | null;
};

export class VaultFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VaultFormatError";
  }
}

// -----------------------------------------------------------------------------
// Markdown
// -----------------------------------------------------------------------------

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/** Divide uma linha de tabela Markdown em células, respeitando `\|` (usado em links do Obsidian). */
export function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (char === "\\" && trimmed[index + 1] === "|") {
      current += "|";
      index += 1;
    } else if (char === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

export type MarkdownTable = { headers: string[]; rows: Record<string, string>[] };

/** Lê a primeira tabela cujo cabeçalho começa pela coluna indicada. */
export function parseFirstTable(markdown: string, firstHeader: string): MarkdownTable | null {
  const lines = normalizeNewlines(markdown).split("\n");
  for (let index = 0; index < lines.length - 1; index += 1) {
    const line = lines[index]?.trim() ?? "";
    if (!line.startsWith("|")) continue;
    const headers = splitTableRow(line);
    if (headers[0]?.toLowerCase() !== firstHeader.toLowerCase()) continue;
    const separator = lines[index + 1]?.trim() ?? "";
    if (!/^\|?\s*:?-{3,}/.test(separator)) continue;
    const rows: Record<string, string>[] = [];
    for (let rowIndex = index + 2; rowIndex < lines.length; rowIndex += 1) {
      const rowLine = lines[rowIndex]?.trim() ?? "";
      if (!rowLine.startsWith("|")) break;
      const cells = splitTableRow(rowLine);
      const row: Record<string, string> = {};
      headers.forEach((header, cellIndex) => {
        row[header] = cells[cellIndex] ?? "";
      });
      rows.push(row);
    }
    return { headers, rows };
  }
  return null;
}

/** Remove marcação de ênfase (`**`, `*`, `_`) e espaços extras. */
export function stripEmphasis(value: string): string {
  return value.replace(/\*\*|\*|__/g, "").replace(/\s+/g, " ").trim();
}

/** Primeiro link do Obsidian (`[[alvo|rótulo]]`) de um texto. */
export function parseWikiLink(value: string): { target: string; alias: string | null } | null {
  const match = /\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/.exec(value);
  if (!match?.[1]) return null;
  return { target: match[1].trim(), alias: match[2]?.trim() || null };
}

/** Campos simples `chave: valor` do frontmatter YAML. */
export function parseFrontmatter(markdown: string): Record<string, string> {
  const text = normalizeNewlines(markdown);
  if (!text.startsWith("---\n")) return {};
  const end = text.indexOf("\n---", 4);
  if (end === -1) return {};
  const fields: Record<string, string> = {};
  for (const line of text.slice(4, end).split("\n")) {
    const match = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (match?.[1]) fields[match[1]] = (match[2] ?? "").trim();
  }
  return fields;
}

/** Linhas de uma seção `## Título` (até a próxima seção de mesmo nível ou superior). */
export function sectionLines(markdown: string, title: string): string[] {
  const lines = normalizeNewlines(markdown).split("\n");
  const start = lines.findIndex((line) => /^##\s+/.test(line) && stripEmphasis(line.replace(/^##\s+/, "")).toLowerCase() === title.toLowerCase());
  if (start === -1) return [];
  const result: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,2}\s+/.test(line)) break;
    result.push(line);
  }
  return result;
}

// -----------------------------------------------------------------------------
// Normalização
// -----------------------------------------------------------------------------

function nullIfPlaceholder(value: string | undefined): string | null {
  const cleaned = stripEmphasis(value ?? "");
  if (!cleaned || cleaned === "-" || cleaned === "—") return null;
  return cleaned;
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function nameKey(value: string): string {
  return slugify(stripEmphasis(value));
}

export function mapCompany(value: string | undefined): VaultAgentCompany | null {
  const key = slugify(value ?? "");
  if (key === "ambas") return "BOTH";
  if (key === "azul360" || key === "azul-360") return "AZUL360";
  if (key === "credito-360" || key === "credito360") return "CREDITO360";
  return null;
}

/** Classifica a situação escrita no cofre. O texto original é sempre preservado à parte. */
export function mapStatus(value: string | undefined): VaultAgentStatus {
  const text = slugify(value ?? "");
  if (!text) return "UNKNOWN";
  if (text.includes("descontinuad")) return "DISCONTINUED";
  if (text.startsWith("so-regra")) return "RULES_ONLY";
  if (text.includes("pendente")) return "SETUP_PENDING";
  if (text.startsWith("ativ") || text.startsWith("ligad")) return "ACTIVE";
  return "UNKNOWN";
}

/** "22 ativas", "1 ativa" ou um link `[[…|40 ativas]]` → número de regras ativas. */
export function parseActiveRules(value: string | undefined): number | null {
  const text = parseWikiLink(value ?? "")?.alias ?? value ?? "";
  const match = /(\d+)\s+ativa/i.exec(text);
  return match?.[1] ? Number(match[1]) : null;
}

/** "agentes/jaqueline-geral/jaqueline" → slug "jaqueline-geral" e caminho do arquivo. */
export function fichaFromLink(value: string | undefined): { slug: string; sourcePath: string } | null {
  const link = parseWikiLink(value ?? "");
  if (!link) return null;
  const parts = link.target.split("/").filter(Boolean);
  if (parts[0] !== VAULT_AGENTS_DIR || parts.length < 3) return null;
  if (parts.some((part) => part === "." || part === "..")) return null;
  const file = parts.join("/");
  return { slug: slugify(parts[1] ?? ""), sourcePath: file.endsWith(".md") ? file : `${file}.md` };
}

/**
 * "Quem passa para quem": cada frase "assunto: **Agente**" vira um assunto daquela agente.
 * Frases sem agente em negrito (ex.: "Cliente sem resposta: gerente de carteira") são ignoradas.
 */
export function parseHandoffs(markdown: string): Map<string, string[]> {
  const byAgent = new Map<string, string[]>();
  for (const line of sectionLines(markdown, "Quem passa para quem")) {
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)?.[1];
    if (!bullet) continue;
    for (const sentence of bullet.split(/(?<=\.)\s+/)) {
      const match = /^(.+?):\s*\*\*([^*]+)\*\*/.exec(sentence.trim());
      if (!match?.[1] || !match[2]) continue;
      const key = nameKey(match[2]);
      const topic = stripEmphasis(match[1]);
      byAgent.set(key, [...(byAgent.get(key) ?? []), topic]);
    }
  }
  return byAgent;
}

// -----------------------------------------------------------------------------
// Montagem do catálogo
// -----------------------------------------------------------------------------

export type VaultFiles = {
  readme: string;
  map: string;
  /** Conteúdo das fichas, pelo caminho relativo ao cofre. Fichas ausentes são toleradas. */
  fichas: Record<string, string>;
};

/** Caminhos das fichas citadas no README (para o leitor de arquivos saber o que abrir). */
export function listFichaPaths(readme: string): string[] {
  const table = parseFirstTable(readme, "Agente");
  if (!table) return [];
  return table.rows.map((row) => fichaFromLink(row["Ficha"])?.sourcePath).filter((path): path is string => Boolean(path));
}

export function buildAgentCatalog(files: VaultFiles): VaultAgentRecord[] {
  const readmeTable = parseFirstTable(files.readme, "Agente");
  const mapTable = parseFirstTable(files.map, "Agente");
  if (!readmeTable && !mapTable) {
    throw new VaultFormatError(
      `Nenhuma tabela de agentes encontrada em ${VAULT_MAP_PATH} nem em ${VAULT_README_PATH}. O formato do cofre mudou?`,
    );
  }

  const readmeByName = new Map((readmeTable?.rows ?? []).map((row) => [nameKey(row["Agente"] ?? ""), row]));
  const mapByName = new Map((mapTable?.rows ?? []).map((row) => [nameKey(row["Agente"] ?? ""), row]));
  const handoffs = parseHandoffs(files.map);

  // Ordem: a do mapa oficial, seguida das agentes que só aparecem no README.
  const keys = [...new Set([...mapByName.keys(), ...readmeByName.keys()])].filter(Boolean);
  const records: VaultAgentRecord[] = [];
  const seenSlugs = new Set<string>();

  for (const key of keys) {
    const mapRow = mapByName.get(key);
    const readmeRow = readmeByName.get(key);
    const name = stripEmphasis(mapRow?.["Agente"] ?? readmeRow?.["Agente"] ?? "");
    if (!name) continue;
    const ficha = fichaFromLink(readmeRow?.["Ficha"]);
    const slug = ficha?.slug || slugify(name);
    if (seenSlugs.has(slug)) {
      throw new VaultFormatError(`Duas agentes com o mesmo identificador "${slug}" no cofre.`);
    }
    seenSlugs.add(slug);

    const situation = mapRow?.["Situação"] ?? readmeRow?.["Situação"];
    const updated = ficha ? parseFrontmatter(files.fichas[ficha.sourcePath] ?? "")["atualizado"] : undefined;

    records.push({
      slug,
      name,
      area: nullIfPlaceholder(mapRow?.["Setor"]) ?? nullIfPlaceholder(readmeRow?.["Área"]) ?? "Não informado no cofre",
      company: mapCompany(readmeRow?.["Empresa"]),
      headerLine: nullIfPlaceholder(mapRow?.["Cabeçalho da mensagem"]),
      whereActs: nullIfPlaceholder(mapRow?.["Onde atua"]),
      summary: nullIfPlaceholder(mapRow?.["O que faz"]),
      humanOwner: nullIfPlaceholder(mapRow?.["Dono humano"]) ?? nullIfPlaceholder(readmeRow?.["Dono humano"]),
      status: mapStatus(situation),
      statusNote: nullIfPlaceholder(situation),
      activeRules: parseActiveRules(readmeRow?.["Regras"]),
      handoffs: handoffs.get(key) ?? [],
      sourcePath: ficha && files.fichas[ficha.sourcePath] !== undefined ? ficha.sourcePath : null,
      sourceUpdatedAt: updated && /^\d{4}-\d{2}-\d{2}$/.test(updated) ? updated : null,
    });
  }

  if (records.length === 0) {
    throw new VaultFormatError("As tabelas de agentes do cofre estão vazias.");
  }
  return records;
}
