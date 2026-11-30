/** Painel · provas do ano e do mês: leitura por IA (chamada real à OpenAI quando há chave) e cadastro manual. */
import { expect, test, type Page } from "@playwright/test";

async function staffLogin(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("e-mail").fill("admin.fixture.provas@exemplo.test");
  await page.getByRole("button", { name: "Receber código" }).click();
  await page.getByLabel(/código enviado/).fill((await page.getByRole("status").locator("strong").textContent())!.trim());
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForLoadState("networkidle");
}

const TEXTO = `FIXTURE · Calendário que recebemos por e-mail:
1) Fixture Maratona de Fortaleza 2027 — domingo, 13 de junho de 2027, Fortaleza (CE). Distâncias: 5 km, 10 km, 21 km e 42 km. Organização: Fixture Eventos. Inscrições em https://exemplo.test/fortaleza
2) Fixture Circuito Nacional Noite — etapas em várias capitais do Brasil ao longo de 2027, provas de 5 e 10 km. Datas a confirmar.`;

test("provas: a IA lê o texto e organiza; a equipe confere, publica e arquiva", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco e IA: roda uma vez");
  test.setTimeout(180_000);
  await staffLogin(page);
  await page.goto("/admin/provas?ano=2027");
  test.skip(await page.getByText("A IA ainda não está configurada").isVisible(), "sem OPENAI_API_KEY");
  await page.getByLabel("Texto e imagens para a IA ler").fill(TEXTO);
  await page.getByRole("button", { name: "ler com IA" }).click();
  await expect(page.getByText(/prova\(s\) encontrada\(s\)/)).toBeVisible({ timeout: 150_000 });
  const titles = page.getByLabel("Nome da prova");
  expect(await titles.count()).toBeGreaterThanOrEqual(2);
  const all = await titles.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(all.join(" | ")).toMatch(/Fortaleza/);
  expect(all.join(" | ")).toMatch(/Circuito/);

  // a prova de Fortaleza: cidade e data lidas; publica
  const idx = all.findIndex((t) => /Fortaleza/.test(t));
  const editor = page.locator("div.rounded-xl").filter({ has: page.getByLabel("Nome da prova") }).nth(idx);
  await expect(editor.getByLabel("Data (se confirmada)")).toHaveValue("2027-06-13");
  await editor.getByRole("button", { name: "salvar e publicar" }).click();
  await expect(page.getByText(/Salva: .*Fortaleza/)).toBeVisible();
  const saved = all[idx]!; // a IA pode limpar o nome (ex.: tirar "Fixture")

  await page.reload();
  const card = page.locator("li").filter({ hasText: saved }).first();
  await expect(card).toContainText("publicada");
  await expect(card).toContainText("Fortaleza/CE");
  const before = await page.locator("li").filter({ hasText: saved }).count();
  await card.getByRole("button", { name: "arquivar" }).click();
  await expect(page.locator("li").filter({ hasText: saved })).toHaveCount(before - 1);
});

test("provas: cadastro à mão exige o lugar de acordo com o alcance", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  await staffLogin(page);
  await page.goto("/admin/provas?ano=2027");
  await page.getByText("Cadastrar à mão").click();
  const form = page.locator("details");
  await form.getByLabel("Nome da prova").fill("Fixture Meia do Estado");
  await form.getByRole("radio", { name: "Um estado" }).click();
  await form.getByRole("button", { name: "salvar como rascunho" }).click();
  await expect(form.getByText("Escolha o estado")).toBeVisible();
  await form.getByLabel("Estado").selectOption("PA");
  await form.getByRole("button", { name: "salvar como rascunho" }).click();
  await expect(form.getByText(/Salva: Fixture Meia do Estado/)).toBeVisible();
  await page.reload();
  const card = page.locator("li").filter({ hasText: "Fixture Meia do Estado" }).first();
  await expect(card).toContainText("estado: PA");
  await card.getByRole("button", { name: "arquivar" }).click();
});
