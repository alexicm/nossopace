import { test, expect, type Page } from "@playwright/test";

/** CNPJ válido com a base de teste 11.222.333 (respondida localmente, sem internet). */
function testCnpj(seed: number) {
  const b = `11222333${String(seed % 10000).padStart(4, "0")}`.split("").map(Number);
  const dv = (n: number[], w: number[]) => { const r = n.reduce((a, x, i) => a + x * w[i]!, 0) % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(b, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dv([...b, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...b, d1, d2].join("");
}

async function loginByCode(page: Page, email: string) {
  await page.goto("/entrar");
  await page.getByLabel("e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  const code = (await page.getByRole("status").locator("strong").textContent())!.trim();
  await page.getByLabel(/código enviado/).fill(code);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForLoadState("networkidle");
}

test("assessoria: cadastro com CNPJ → em análise → equipe aprova → nível CNPJ verificado", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  const run = Date.now();
  const email = `assessoria.${run}@exemplo.test`;
  const name = `Fixture Assessoria ${run}`;

  await page.goto("/assessorias");
  await expect(page.getByRole("heading", { name: "sua assessoria no nosso pace." })).toBeVisible();
  await page.getByRole("link", { name: "Cadastrar minha assessoria" }).click();

  await page.getByLabel("E-mail do responsável").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  const code = (await page.getByRole("status").locator("strong").textContent())!.trim();
  await page.getByLabel(/Código enviado/).fill(code);
  await page.getByRole("button", { name: "Confirmar" }).click();

  await page.getByLabel("Nome da assessoria").fill(name);
  await page.getByRole("button", { name: "Clube de corrida" }).click();
  await page.getByLabel("Instagram").fill("@fixture_assessoria");
  await page.getByLabel("CNPJ (opcional)").fill(testCnpj(run));
  await expect(page.getByText("CNPJ ativo na Receita Federal")).toBeVisible({ timeout: 15000 });
  await page.getByLabel("Nome completo").fill("Fixture Responsavel Teste");
  await page.getByLabel("WhatsApp").fill("(62) 99999-0000");
  await page.getByLabel("Cidade", { exact: true }).fill("Goiânia");
  await page.getByLabel("Estado", { exact: true }).selectOption("GO");
  await page.getByRole("button", { name: "Enviar cadastro" }).click();
  await expect(page.getByText("É preciso aceitar os termos")).toBeVisible();
  await page.getByLabel(/Confirmo que represento/).check();
  await page.getByRole("button", { name: "Enviar cadastro" }).click();

  await expect(page).toHaveURL(/\/assessoria$/, { timeout: 15000 });
  await expect(page.getByRole("status").filter({ hasText: "situação" })).toContainText("em análise");

  // Equipe aprova
  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await loginByCode(admin, "admin.fixture.clubes@exemplo.test");
  await admin.goto("/admin/assessorias?status=EM_ANALISE");
  await admin.getByRole("link", { name: new RegExp(name) }).click();
  await expect(admin.getByText("ativo na Receita")).toBeVisible();
  await admin.getByRole("button", { name: "aprovar" }).click();
  await expect(admin.getByText("CNPJ verificado").first()).toBeVisible();
  await ctx.close();

  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "situação" })).toContainText("aprovada");
  await expect(page.locator('[aria-current="step"]')).toContainText("CNPJ verificado");
});

test("empresa: escolhe o caminho, envia e aparece no quadro do painel", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  const company = `Fixture Empresa ${Date.now()}`;
  await page.goto("/empresas");
  await page.getByRole("link", { name: /Apoiar atletas/ }).click();
  await expect(page.getByRole("heading", { name: "apoiar atletas." })).toBeVisible();
  await page.getByLabel("Nome da empresa").fill(company);
  await page.getByLabel("Seu nome").fill("Fixture Contato Teste");
  await page.getByLabel("E-mail").fill("empresa.fixture@exemplo.test");
  await page.getByLabel(/Aceito que o Nosso Pace/).check();
  await page.getByRole("button", { name: "Quero conversar" }).click();
  await expect(page.getByText("obrigado! vamos falar com você.")).toBeVisible();

  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await loginByCode(admin, "admin.fixture.empresas@exemplo.test");
  await admin.goto("/admin/empresas?caminho=apoio_atletas");
  const card = admin.locator("[data-lead]").filter({ hasText: company });
  await expect(card).toBeVisible();
  await card.getByPlaceholder("anotação da equipe").fill("FIXTURE ligar na segunda");
  await card.getByRole("button", { name: /mover para “contatado”/ }).click();
  await expect(admin.getByRole("region", { name: "contatado" }).locator("[data-lead]").filter({ hasText: company })).toBeVisible();
  await ctx.close();
});

test("site: páginas de assessorias e empresas sem rolagem lateral", async ({ page }) => {
  for (const u of ["/assessorias", "/assessorias/cadastro", "/empresas?caminho=parceria"]) {
    await page.goto(u);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), u).toBe(true);
  }
});
