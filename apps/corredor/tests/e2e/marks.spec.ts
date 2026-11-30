/** Campanha do ranking: "não achei minha prova" → corredor cadastra a marca → equipe aprova → marca no perfil e no ranking. */
import { expect, test, type Page } from "@playwright/test";

function cpf(seed: number) {
  const base = String(400000000 + ((seed * 7919) % 499999999)).slice(0, 9).split("").map(Number);
  const dv = (a: number[]) => { const s = a.reduce((x, d, i) => x + d * (a.length + 1 - i), 0); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(base); return [...base, d1, dv([...base, d1])].join("");
}
const code = async (page: Page) => (await page.getByRole("status").locator("strong").textContent())!.trim();

async function signup(page: Page, email: string, name: string, seed: number) {
  await page.goto("/cadastro");
  await page.getByLabel("seu e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  await page.getByLabel(/código enviado/).fill(await code(page));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await page.getByLabel("nome completo").fill(name);
  for (const id of ["terms", "privacy", "adult"]) await page.locator(`label[for=${id}]`).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("CPF").fill(cpf(seed));
  await page.getByLabel("data de nascimento").fill("1991-03-03");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("CEP").fill("74000-000");
  await page.getByRole("button", { name: "a cidade está errada ou não sei o CEP" }).click();
  await page.getByLabel("estado").selectOption("GO");
  await page.getByLabel("cidade").fill("Goiânia");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: /Pular por agora/ }).click();
  await page.getByRole("button", { name: "intermediário" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Gerar minha carteirinha" }).click();
  await expect(page.getByRole("heading", { name: /pronto! sua carteirinha chegou/ })).toBeVisible({ timeout: 15000 });
}

test("marca informada: corredor cadastra, equipe aprova com ranking, marca aparece conferida", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  test.setTimeout(120_000);
  const run = Date.now();
  const event = `Fixture Corrida Informada ${run}`;
  await signup(page, `marca.${run}@exemplo.test`, `Fixture Marca ${String(run).slice(-5)}`, run % 100000);

  await page.getByRole("link", { name: /Colocar minhas marcas/ }).click();
  await expect(page.getByRole("heading", { name: "coloque suas melhores marcas." })).toBeVisible();
  await page.getByLabel("Nome da prova").fill(event);
  await page.getByLabel("Data da prova").fill("2026-05-10");
  await page.getByLabel("Cidade", { exact: true }).fill("Goiânia");
  await page.getByLabel("Estado", { exact: true }).selectOption("GO");
  await page.getByRole("button", { name: "10 km", exact: true }).click();
  await page.getByLabel("horas").fill("0");
  await page.getByLabel("min").fill("3");
  await page.getByLabel("seg").fill("0");
  await page.getByRole("button", { name: "feminino" }).click();
  await page.getByRole("button", { name: "Enviar minha marca" }).click();
  await expect(page.getByText(/tempo parece estranho/)).toBeVisible(); // 3 min para 10 km: confere
  await page.getByLabel("min").fill("48");
  await page.getByLabel("seg").fill("30");
  await page.getByRole("button", { name: "Enviar minha marca" }).click();
  await expect(page.getByText("marca enviada!")).toBeVisible();
  const mine = page.getByRole("list", { name: "Marcas que você cadastrou" }).locator("li").filter({ hasText: event });
  await expect(mine).toContainText("em conferência");

  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await admin.goto("/entrar");
  await admin.getByLabel("e-mail").fill("admin.fixture.marcas@exemplo.test");
  await admin.getByRole("button", { name: "Receber código" }).click();
  await admin.getByLabel(/código enviado/).fill(await code(admin));
  await admin.getByRole("button", { name: "Entrar" }).click();
  await admin.waitForLoadState("networkidle");
  await admin.goto("/admin/corridas/marcas");
  const row = admin.locator("[data-mark]").filter({ hasText: event });
  await expect(row).toContainText("0:48:30");
  await expect(row.getByLabel("entra no ranking do Brasil")).toBeChecked();
  await row.getByRole("button", { name: "aprovar marca" }).click();
  await expect(admin.locator("[data-mark]").filter({ hasText: event })).toHaveCount(0);
  await admin.goto("/admin/corridas/marcas?fila=APROVADA");
  await expect(admin.locator("[data-mark]").filter({ hasText: event })).toContainText("aprovada · no ranking");
  await admin.goto(`/admin/corridas?q=${encodeURIComponent(event)}`);
  await expect(admin.getByRole("row").filter({ hasText: event })).toContainText("no ranking");
  await ctx.close();

  await page.reload();
  await expect(page.getByRole("list", { name: "Marcas que você cadastrou" }).locator("li").filter({ hasText: event })).toContainText("conferida ✓ · no ranking");
  await page.goto("/minha-conta/conquistas");
  await expect(page.getByText(/0:48:30/).first()).toBeVisible(); // melhor tempo de 10 km
});
