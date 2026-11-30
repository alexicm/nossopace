/** Painel · corredores e LGPD: suspender/reativar carteirinha e exclusão de verdade (contas FIXTURE @exemplo.test). */
import { expect, test, type Page } from "@playwright/test";

function cpf(seed: number) {
  const base = String(300000000 + ((seed * 7919) % 599999999)).slice(0, 9).split("").map(Number);
  const dv = (a: number[]) => { const s = a.reduce((x, d, i) => x + d * (a.length + 1 - i), 0); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(base); return [...base, d1, dv([...base, d1])].join("");
}
async function code(page: Page) { return (await page.getByRole("status").locator("strong").textContent())!.trim(); }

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
  await page.getByLabel("data de nascimento").fill("1990-05-05");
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

async function staffLogin(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("e-mail").fill("admin.fixture.lgpd@exemplo.test");
  await page.getByRole("button", { name: "Receber código" }).click();
  await page.getByLabel(/código enviado/).fill(await code(page));
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForLoadState("networkidle");
}

test("corredores + LGPD: suspender, reativar e apagar a conta de verdade", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  test.setTimeout(120_000);
  const run = Date.now();
  const email = `lgpd.${run}@exemplo.test`;
  const name = `Fixture Lgpd ${String(run).slice(-5)}`;
  await signup(page, email, name, run % 100000);

  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await staffLogin(admin);
  await admin.goto(`/admin/corredores?q=${encodeURIComponent(email)}`);
  await admin.getByRole("link", { name }).click();
  await expect(admin.getByText("carteirinha ativa").first()).toBeVisible();
  await expect(admin.getByText(/só os 2 últimos/)).toBeVisible(); // CPF nunca aparece inteiro

  // suspender exige motivo
  await admin.getByPlaceholder(/motivo/).fill("FIXTURE teste");
  await admin.getByRole("button", { name: "suspender carteirinha" }).click();
  await expect(admin.getByText("suspensa").first()).toBeVisible();
  await admin.getByRole("button", { name: "reativar carteirinha" }).click();
  await expect(admin.getByText("carteirinha ativa").first()).toBeVisible();

  // a suspensão desconectou a pessoa: ela entra de novo e pede a exclusão
  await page.goto("/minha-conta/perfil");
  await expect(page).toHaveURL(/\/entrar/);
  await page.getByLabel("e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  await page.getByLabel(/código enviado/).fill(await code(page));
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/minha-conta/);
  await page.goto("/minha-conta/perfil");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Pedir exclusão da conta" }).click();
  await expect(page.getByText("Pedido de exclusão registrado.")).toBeVisible();

  // equipe apaga de verdade
  await admin.goto("/admin/lgpd");
  const req = admin.locator("[data-lgpd]").filter({ hasText: name });
  await expect(req).toBeVisible();
  await expect(req.getByText(/faltam 1[45] dia/)).toBeVisible();
  await req.getByPlaceholder("digite EXCLUIR").fill("EXCLUIR");
  await req.getByRole("button", { name: "apagar conta e concluir" }).click();
  await expect(admin.locator("[data-lgpd]").filter({ hasText: name })).toHaveCount(0);
  await admin.goto(`/admin/corredores?q=${encodeURIComponent(email)}`);
  await expect(admin.getByText("Ninguém com esse filtro.")).toBeVisible(); // e-mail não existe mais
  await admin.goto("/admin/lgpd?ver=concluidos");
  await expect(admin.getByText(/Conta e dados pessoais apagados/).first()).toBeVisible();
  await ctx.close();

  // a pessoa foi desconectada e a conta não existe mais
  await page.goto("/minha-conta");
  await expect(page).toHaveURL(/\/entrar/);
});
