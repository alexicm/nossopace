/** Painel · equipe e papéis na prática + foto oficial do ranking. */
import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/entrar");
  await page.getByLabel("e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  await page.getByLabel(/código enviado/).fill((await page.getByRole("status").locator("strong").textContent())!.trim());
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForLoadState("networkidle");
}

test("equipe: dar acesso só de leitura, conferir que nada grava e tirar o acesso", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  test.setTimeout(120_000);
  const viewer = `leitura.${Date.now()}@exemplo.test`;
  await login(page, "admin.fixture@exemplo.test");
  await page.goto("/admin/equipe");
  await page.getByLabel("e-mail").fill(viewer);
  await page.getByLabel("papel").selectOption("viewer");
  await page.getByRole("button", { name: "dar acesso" }).click();
  await expect(page.locator("li").filter({ hasText: viewer })).toContainText("só leitura");

  const ctx = await browser.newContext();
  const v = await ctx.newPage();
  await login(v, viewer);
  await v.goto("/admin");
  await expect(v.getByRole("heading", { name: "visão geral." })).toBeVisible();
  await expect(v.getByText("só leitura").first()).toBeVisible();
  await v.goto("/admin/corridas/nova");
  await expect(v.getByText("Seu papel só permite ver.")).toBeVisible();
  await expect(v.getByRole("button", { name: "criar corrida" })).toBeDisabled();

  await page.reload();
  await page.locator("li").filter({ hasText: viewer }).getByRole("button", { name: "tirar acesso" }).click();
  await expect(page.locator("li").filter({ hasText: viewer })).toContainText("sem acesso");
  expect((await v.request.get("/admin")).status()).toBe(404);
  await ctx.close();

  await page.goto("/admin/atividades?o=staff.");
  await expect(page.getByText("mudou a equipe").first()).toBeVisible();
  await expect(page.getByText("desativou pessoa da equipe").first()).toBeVisible();
});

test("ranking: recalcular a foto oficial e torná-la oficial", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "fluxo com banco: roda uma vez");
  test.setTimeout(120_000);
  await login(page, "admin.fixture.dados@exemplo.test");
  await page.goto("/admin/qualidade?aba=ranking");
  await page.getByRole("button", { name: "recalcular agora" }).click();
  await expect(page.getByText(/no ranking/).first()).toBeVisible({ timeout: 60_000 });
  const publish = page.getByRole("button", { name: /tornar oficiais/ });
  if (await publish.count()) {
    await publish.click();
    await expect(page.getByText("nova, não oficial")).toHaveCount(0);
  }
  await expect(page.getByText("oficial").first()).toBeVisible();
});
