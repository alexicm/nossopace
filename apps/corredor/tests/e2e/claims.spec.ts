/**
 * Reivindicação: candidato → "é meu" + peito → em análise → admin aprova → perfil com resultado validado e carimbos.
 * Contas são FIXTURE (@exemplo.test). Após rodar, limpe o banco local com tests/cleanup-fixtures.mts.
 */
import { expect, test, type Page } from "@playwright/test";

function cpf(seed: number) {
  const base = String(200000000 + ((seed * 7919) % 699999999)).slice(0, 9).split("").map(Number);
  const dv = (a: number[]) => { const s = a.reduce((x, d, i) => x + d * (a.length + 1 - i), 0); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(base); return [...base, d1, dv([...base, d1])].join("");
}

async function login(page: Page, email: string) {
  await page.goto("/entrar");
  await page.getByLabel("e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  const code = (await page.getByRole("status").locator("strong").textContent())!.trim();
  await page.getByLabel(/código enviado/).fill(code);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/(cadastro|minha-conta)/);
}

async function quickSignup(page: Page, email: string, seed: number) {
  await page.goto("/cadastro");
  await page.getByLabel("seu e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  const code = (await page.getByRole("status").locator("strong").textContent())!.trim();
  await page.getByLabel(/código enviado/).fill(code);
  await page.getByRole("button", { name: "Confirmar" }).click();
  await page.getByLabel("nome completo").fill("Fixture Reivindicacao Teste");
  for (const id of ["terms", "privacy", "adult"]) await page.locator(`label[for=${id}]`).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("CPF").fill(cpf(seed));
  await page.getByLabel("data de nascimento").fill("1988-02-02");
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

test("reivindicar resultado → admin aprova → perfil validado com carimbos e marca", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop");
  const run = Date.now();
  await quickSignup(page, `fixture.claim.${run}@exemplo.test`, run % 100000);

  await page.goto("/minha-conta");
  await expect(page.getByText("cadê suas corridas?")).toBeVisible();
  await expect(page.getByText(/1 de 14 medalhas/)).toBeVisible(); // só fundador

  await page.goto("/minha-conta/resultados");
  await page.getByPlaceholder(/fixture/i).fill("silva");
  await page.getByRole("button", { name: "Procurar" }).click();
  await expect(page.getByText(/resultado\(s\) · atenção/)).toBeVisible();
  const first = page.locator("li").filter({ has: page.getByRole("button", { name: "é meu" }) }).first();
  const eventLine = await first.locator("p").nth(1).textContent();
  await first.getByRole("button", { name: "é meu" }).click();
  await page.getByLabel("seu número de peito nessa corrida").fill("0");
  await page.getByRole("button", { name: "Enviar para conferir" }).click();
  await expect(page.getByText(/O número de peito não bateu/)).toBeVisible();
  await expect(page.getByText("conferindo").first()).toBeVisible();

  // Admin aprova
  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await login(admin, "admin.fixture@exemplo.test"); // o /admin só exige estar na allowlist (ADMIN_EMAILS)
  await admin.goto("/admin");
  await expect(admin.getByText(/reivindicações de resultados/)).toBeVisible();
  const claimsSection = admin.locator("section").filter({ hasText: "reivindicações de resultados" });
  const rows = claimsSection.locator("tbody tr").filter({ hasText: "Fixture Reivindicacao Teste" });
  while ((await rows.count()) > 0) {
    const n = await rows.count();
    await rows.first().getByPlaceholder("motivo").fill("FIXTURE teste automatizado");
    await rows.first().getByRole("button", { name: "aprovar" }).click();
    await expect(rows).toHaveCount(n - 1);
  }
  await ctx.close();

  await page.goto("/minha-conta");
  await expect(page.getByRole("heading", { name: "minhas corridas." })).toBeVisible();
  await expect(page.getByText("conferido").first()).toBeVisible();
  await expect(page.getByText(/[3-9] de 14 medalhas/)).toBeVisible(); // fundador + 1ª prova + distância (+ especiais se houver)
  await expect(page.getByText(/1 melhor tempo conferido/)).toBeVisible();
  expect(eventLine).toBeTruthy();
  await page.waitForTimeout(1500); // carimbos "batem" no papel (animação curta)
  await page.screenshot({ path: "../../data/qa/perfil-validado.png", fullPage: true });
  await page.goto("/minha-conta/conquistas");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "../../data/qa/conquistas.png", fullPage: true });
});
