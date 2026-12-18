import { expect, test, type APIRequestContext } from "@playwright/test";
import { TEST_ADMIN } from "../support/test-database";

/**
 * Jornada comercial completa pela API, em sequência, como o FRONTEND-LUZA faz:
 * login → lead → conversão com oportunidade → Kanban → mudança de etapa → atividade → logout.
 * Roda contra o build de produção (`next start`) e o banco de TESTE.
 */
test.describe.configure({ mode: "serial" });

const LEAD_NAME = "Carla Mendes";
const COMPANY = "Transportes Horizonte";
const DEAL_TITLE = "Agente de atendimento — Horizonte";

type Ok<T> = { ok: true; data: T };
type Fail = { ok: false; error: { code: string; message: string; fieldErrors?: Record<string, string[]> } };

let api: APIRequestContext;
let token = "";
let leadId = "";
let dealId = "";

function auth() {
  return { Authorization: `Bearer ${token}` };
}

test.beforeAll(async ({ playwright, baseURL }) => {
  api = await playwright.request.newContext({ baseURL });
});

test.afterAll(async () => {
  await api.dispose();
});

test("identifica a API e recusa rotas sem sessão", async () => {
  const root = await api.get("/");
  expect(root.status()).toBe(200);
  expect(await root.json()).toMatchObject({ service: "API LuzaIA", api: "/api/v1" });

  const health = await api.get("/api/health");
  expect(health.status()).toBe(200);

  const page = await api.get("/login");
  expect(page.status()).toBe(404);
  expect(((await page.json()) as Fail).error.code).toBe("NOT_FOUND");

  const me = await api.get("/api/v1/me");
  expect(me.status()).toBe(401);
  expect(((await me.json()) as Fail).error.code).toBe("UNAUTHENTICATED");

  const forged = await api.get("/api/v1/me", { headers: { Authorization: "Bearer token-invalido" } });
  expect(forged.status()).toBe(401);
});

test("recusa escrita vinda de outra origem", async () => {
  const response = await api.post("/api/v1/auth/login", {
    headers: { Origin: "https://malicioso.example" },
    data: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
  });
  expect(response.status()).toBe(403);
});

test("recusa credenciais inválidas e faz login", async () => {
  const wrong = await api.post("/api/v1/auth/login", {
    data: { email: TEST_ADMIN.email, password: "Senha-Errada-2026" },
  });
  expect(wrong.ok()).toBe(false);
  expect(((await wrong.json()) as Fail).error.message).toBe("E-mail ou senha inválidos.");

  const response = await api.post("/api/v1/auth/login", {
    data: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
  });
  expect(response.status()).toBe(200);
  const body = (await response.json()) as Ok<{ token: string; expiresAt: string }>;
  token = body.data.token;
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

  const me = await api.get("/api/v1/me", { headers: auth() });
  expect(me.status()).toBe(200);
  expect(((await me.json()) as Ok<{ email: string }>).data.email).toBe(TEST_ADMIN.email);
});

test("cadastra um lead com validação", async () => {
  const invalid = await api.post("/api/v1/crm/leads", { headers: auth(), data: { document: "11.222.333/0001-80" } });
  expect(invalid.status()).toBe(422);
  const errors = ((await invalid.json()) as Fail).error.fieldErrors ?? {};
  expect(errors.name).toContain("Campo obrigatório.");
  expect(errors.document).toContain("CPF ou CNPJ inválido.");

  const created = await api.post("/api/v1/crm/leads", {
    headers: auth(),
    data: { name: LEAD_NAME, companyName: COMPANY, document: "11.222.333/0001-81", email: "carla@horizonte.example" },
  });
  expect(created.status()).toBe(201);
  leadId = ((await created.json()) as Ok<{ id: string }>).data.id;

  const lead = await api.get(`/api/v1/crm/leads/${leadId}`, { headers: auth() });
  expect(lead.status()).toBe(200);
  expect(((await lead.json()) as Ok<{ name: string; number: number }>).data).toMatchObject({ name: LEAD_NAME, number: 1 });
});

test("converte o lead em cliente com oportunidade", async () => {
  const response = await api.post(`/api/v1/crm/leads/${leadId}/convert`, {
    headers: auth(),
    data: { mode: "new", type: "COMPANY", clientName: COMPANY, createDeal: true, dealTitle: DEAL_TITLE, dealValue: "15000" },
  });
  expect(response.status()).toBe(200);
  const result = ((await response.json()) as Ok<{ clientId: string; dealId: string | null }>).data;
  expect(result.dealId).toBeTruthy();
  dealId = result.dealId ?? "";
});

type Column = { id: string; kind: string; deals: { id: string; title: string; value: number }[]; total: number };

async function kanbanColumns(): Promise<Column[]> {
  const response = await api.get("/api/v1/crm/deals/kanban", { headers: auth() });
  expect(response.status()).toBe(200);
  return ((await response.json()) as Ok<{ columns: Column[] }>).data.columns;
}

test("mostra a oportunidade no Kanban e muda de etapa", async () => {
  const columns = await kanbanColumns();
  const first = columns.find((column) => column.deals.some((deal) => deal.id === dealId));
  expect(first?.deals.find((deal) => deal.id === dealId)).toMatchObject({ title: DEAL_TITLE, value: 15000 });

  const openStages = columns.filter((column) => column.kind === "OPEN");
  const next = openStages[openStages.findIndex((column) => column.id === first?.id) + 1];
  if (!next) throw new Error("O pipeline padrão precisa de ao menos duas etapas em andamento.");

  const moved = await api.post(`/api/v1/crm/deals/${dealId}/move`, { headers: auth(), data: { stageId: next.id } });
  expect(moved.status()).toBe(200);

  const after = await kanbanColumns();
  expect(after.find((column) => column.id === next.id)?.deals.map((deal) => deal.id)).toContain(dealId);
});

test("agenda uma atividade na oportunidade", async () => {
  const created = await api.post("/api/v1/crm/activities", {
    headers: auth(),
    data: { type: "FOLLOW_UP", subject: "Enviar proposta", dueAt: "2030-01-15T10:00", dealId },
  });
  expect(created.status()).toBe(201);

  const list = await api.get("/api/v1/crm/activities?view=pendentes", { headers: auth() });
  expect(list.status()).toBe(200);
  expect(JSON.stringify(await list.json())).toContain("Enviar proposta");
});

test("faz logout e o token deixa de valer", async () => {
  const response = await api.post("/api/v1/auth/logout", { headers: auth() });
  expect(response.status()).toBe(200);

  const me = await api.get("/api/v1/me", { headers: auth() });
  expect(me.status()).toBe(401);
});
