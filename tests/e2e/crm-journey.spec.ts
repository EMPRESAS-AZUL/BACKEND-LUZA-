import { expect, test, type Page } from "@playwright/test";
import { TEST_ADMIN } from "../support/test-database";

/**
 * Jornada comercial completa, em sequência, como um usuário real:
 * login → lead → conversão com oportunidade → pipeline → nova oportunidade → atividade → logout.
 */
test.describe.configure({ mode: "serial" });

const LEAD_NAME = "Carla Mendes";
const COMPANY = "Transportes Horizonte";
const DEAL_TITLE = "Agente de atendimento — Horizonte";
const SECOND_DEAL = "Agente de cobrança — Horizonte";

let page: Page;
const consoleErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (error) => consoleErrors.push(error.message));
});

test.afterAll(async () => {
  await page.close();
});

test("protege rotas e recusa credenciais inválidas", async () => {
  await page.goto("/crm/leads");
  await expect(page).toHaveURL(/\/login\?next=%2Fcrm%2Fleads/);

  await page.getByLabel("E-mail").fill(TEST_ADMIN.email);
  await page.getByLabel(/^Senha/).fill("Senha-Errada-2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "E-mail ou senha inválidos." })).toBeVisible();
});

test("faz login e volta para a página pedida", async () => {
  await page.getByLabel(/^Senha/).fill(TEST_ADMIN.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/crm\/leads$/);
  await expect(page.getByRole("heading", { name: "Leads", level: 1 })).toBeVisible();
});

test("cadastra um lead com validação", async () => {
  await page.goto("/crm/leads/novo");
  await page.getByLabel(/^CPF ou CNPJ/).fill("11.222.333/0001-80");
  await page.getByRole("button", { name: "Cadastrar lead" }).click();
  await expect(page.getByText("Campo obrigatório.")).toBeVisible();
  await expect(page.getByText("CPF ou CNPJ inválido.")).toBeVisible();

  await page.getByLabel(/^Nome do contato/).fill(LEAD_NAME);
  await page.getByLabel(/^Empresa/).fill(COMPANY);
  await page.getByLabel(/^CPF ou CNPJ/).fill("11.222.333/0001-81");
  await page.getByLabel(/^E-mail/).fill("carla@horizonte.example");
  await page.getByRole("button", { name: "Cadastrar lead" }).click();

  await expect(page).toHaveURL(/\/crm\/leads\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: LEAD_NAME, level: 1 })).toBeVisible();
  await expect(page.getByText(`LD-000001 · ${COMPANY}`)).toBeVisible();
  await expect(page.getByText(`Lead LD-000001 "${LEAD_NAME}" cadastrado`)).toBeVisible();
});

test("converte o lead em cliente com oportunidade", async () => {
  await page.getByRole("button", { name: "Converter em cliente" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(/^Nome \/ razão social/)).toHaveValue(COMPANY);
  await dialog.getByText("Abrir uma oportunidade").click();
  await dialog.getByLabel(/^Título/).fill(DEAL_TITLE);
  await dialog.getByLabel(/^Valor estimado/).fill("15.000,00");
  await dialog.getByRole("button", { name: "Converter" }).click();

  await expect(page).toHaveURL(/\/crm\/oportunidades\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: DEAL_TITLE, level: 1 })).toBeVisible();
  await expect(page.getByText("Entrada em Novo lead")).toBeVisible();
});

test("move a oportunidade no pipeline e registra o histórico", async () => {
  await page.goto("/crm/pipeline");
  const card = `"${DEAL_TITLE}"`;
  await expect(page.getByRole("list", { name: "Oportunidades em Novo lead" }).getByText(DEAL_TITLE)).toBeVisible();

  await page.getByRole("button", { name: `Mover ${card} para outra etapa` }).click();
  await page.getByRole("menuitem", { name: "Qualificação" }).click();
  await expect(page.getByText("Oportunidade movida para Qualificação.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Oportunidades em Qualificação" }).getByText(DEAL_TITLE)).toBeVisible();

  await page.getByRole("button", { name: `Mover ${card} para outra etapa` }).click();
  await page.getByRole("menuitem", { name: "Perdido" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Marcar como perdida" }).click();
  await expect(dialog.getByText("Informe o motivo da perda.")).toBeVisible();
  await dialog.getByLabel(/^Motivo da perda/).fill("Projeto adiado pelo cliente.");
  await dialog.getByRole("button", { name: "Marcar como perdida" }).click();
  await expect(page.getByRole("list", { name: "Oportunidades em Perdido" }).getByText(DEAL_TITLE)).toBeVisible();

  await page.getByRole("list", { name: "Oportunidades em Perdido" }).getByRole("link", { name: DEAL_TITLE }).click();
  await expect(page.getByText(/Motivo: Projeto adiado pelo cliente/)).toBeVisible();
  await expect(page.getByText("Qualificação → Perdido")).toBeVisible();
});

test("cria outra oportunidade para o cliente", async () => {
  await page.goto("/crm/clientes");
  await page.getByRole("link", { name: new RegExp(COMPANY) }).first().click();
  await expect(page).toHaveURL(/\/crm\/clientes\/[0-9a-f-]{36}$/);
  await page.getByRole("link", { name: "Nova oportunidade" }).click();

  await expect(page).toHaveURL(/\/crm\/oportunidades\/nova\?cliente=/);
  await page.getByLabel(/^Título/).fill(SECOND_DEAL);
  await page.getByLabel(/^Valor estimado/).fill("8.500,00");
  await page.getByRole("button", { name: "Criar oportunidade" }).click();

  await expect(page).toHaveURL(/\/crm\/oportunidades\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: SECOND_DEAL, level: 1 })).toBeVisible();
  await expect(page.getByLabel(/^Valor estimado/)).toHaveValue("8.500,00");
  // Valor ponderado = valor × probabilidade padrão da etapa inicial (Novo lead, 10%).
  await expect(page.getByText(/R\$\s850,00 \(10%\)/)).toBeVisible();
});

test("registra e conclui uma atividade vinculada", async () => {
  await page.getByRole("button", { name: "Nova atividade" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Assunto/).fill("Enviar proposta de cobrança");
  await dialog.getByLabel(/^Data e hora/).fill("2026-12-20T14:30");
  await dialog.getByRole("button", { name: "Registrar atividade" }).click();
  const complete = page.getByRole("checkbox", { name: /Concluir "Enviar proposta de cobrança"/ });
  await expect(complete).toBeVisible();

  await page.getByRole("checkbox", { name: /Concluir "Enviar proposta de cobrança"/ }).click();
  await expect(page.getByRole("checkbox", { name: /Reabrir "Enviar proposta de cobrança"/ })).toBeVisible();
});

test("encerra a sessão", async () => {
  await page.getByRole("button", { name: /^Menu do usuário/ }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/crm/pipeline");
  await expect(page).toHaveURL(/\/login/);
  expect(consoleErrors).toEqual([]);
});
