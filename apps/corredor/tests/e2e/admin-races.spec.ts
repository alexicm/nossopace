/** Painel · corridas: criar corrida, importar CSV, publicar e tirar do ranking (FIXTURE "Fixture Corrida …"). */
import { expect, test, type Page } from "@playwright/test";

async function staffLogin(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("e-mail").fill("admin.fixture.dados@exemplo.test");
  await page.getByRole("button", { name: "Receber código" }).click();
  await page.getByLabel(/código enviado/).fill((await page.getByRole("status").locator("strong").textContent())!.trim());
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForLoadState("networkidle");
}

const CSV = ["Pos;Nome;Sexo;Categoria;Tempo;Equipe;Cidade;UF;Peito",
  "1;Fixture Atleta Um;M;M 30-34;00:36:10;Fixture Team;Goiânia;GO;101",
  "2;Fixture Atleta Dois;F;F 25-29;00:39:45;;Anápolis;GO;102",
  "3;Fixture Atleta Tres;M;M 40-44;00:41:02;Fixture Team;Goiânia;GO;103",
  "4;Fixture Atleta Quatro;F;F 35-39;00:44:30;;Brasília;DF;104"].join("\n");

test("corridas: criar, importar CSV, publicar e tirar do ranking", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  test.setTimeout(120_000);
  const name = `Fixture Corrida ${Date.now()}`;
  await staffLogin(page);

  // importar direto (cria a corrida pelo arquivo)
  await page.goto("/admin/corridas/importar");
  await page.locator('input[type="file"]').setInputFiles({ name: "fixture-resultados.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "ler arquivo" }).click();
  await expect(page.getByText(/Achamos/)).toContainText("4 linhas");
  // colunas adivinhadas
  await expect(page.getByLabel("nome do corredor")).toHaveValue("Nome");
  await expect(page.getByLabel("tempo (sem dizer qual)")).toHaveValue("Tempo");
  await page.getByLabel("qual distância?").fill("10K");
  await page.getByLabel("Nome da corrida").fill(name);
  await page.getByLabel("Estado (UF)").fill("GO");
  await page.getByLabel("Como conseguimos este arquivo (autorização)").fill("FIXTURE teste automatizado");
  await page.getByRole("button", { name: /importar 4 linhas/ }).click();
  await expect(page).toHaveURL(/\/admin\/corridas\/importacoes\//, { timeout: 60_000 });
  await expect(page.getByText("terminou")).toBeVisible();

  await page.getByRole("link", { name: /abrir a corrida/ }).click();
  await expect(page.getByRole("heading", { name: new RegExp(name) })).toBeVisible();
  await expect(page.getByText("fora do ranking").first()).toBeVisible();
  await expect(page.getByText(/4 resultados importados/)).toBeVisible();

  await page.getByRole("button", { name: "publicar no ranking" }).click();
  await expect(page.getByText("no ranking").first()).toBeVisible();
  await page.getByRole("button", { name: "tirar do ranking" }).click(); // sem motivo: recusa
  await expect(page.getByRole("heading", { name: "está no ranking", exact: true })).toBeVisible();
  await page.getByPlaceholder(/motivo para tirar/).fill("FIXTURE conferência");
  await page.getByRole("button", { name: "tirar do ranking" }).click();
  await expect(page.getByRole("heading", { name: "fora do ranking", exact: true })).toBeVisible();
  await expect(page.getByText(/tirou do ranking/)).toBeVisible();
});

test("corridas: cadastrar corrida do ano sem data confirmada", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  const name = `Fixture Corrida Calendario ${Date.now()}`;
  await staffLogin(page);
  await page.goto("/admin/corridas/nova");
  await page.getByLabel("Nome da corrida").fill(name);
  await page.getByLabel("Cidade").fill("Belém");
  await page.getByLabel("Estado").selectOption("PA");
  await page.getByRole("button", { name: "criar corrida" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(name) })).toBeVisible();
  await page.goto(`/admin/corridas?q=${encodeURIComponent(name)}`);
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("a confirmar");
});
