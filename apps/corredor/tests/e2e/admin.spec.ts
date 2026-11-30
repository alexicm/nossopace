import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("painel: sem login não aparece (404)", async ({ request }) => {
  expect((await request.get("/admin")).status()).toBe(404);
});

test("painel de exemplo: abre só leitura, com números, filas e mapa; sai pelo botão", async ({ page }) => {
  await page.goto("/admin/demo");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("status").filter({ hasText: "painel de exemplo" })).toContainText("nada pode ser alterado");
  await expect(page.getByRole("heading", { name: "visão geral" })).toBeVisible();
  await expect(page.getByText("precisa de você")).toBeVisible();
  await expect(page.getByRole("img", { name: /Mapa do Brasil/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  await page.getByRole("link", { name: "sair do exemplo" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await page.request.get("/admin")).status()).toBe(404);
});

test("painel de exemplo: fila de pedidos aparece, mas os botões não funcionam", async ({ page }) => {
  await page.goto("/admin/demo");
  await page.goto("/admin/pedidos");
  await expect(page.getByRole("heading", { name: /pedidos “é meu”/ })).toBeVisible();
  await expect(page.getByText(/Painel de exemplo: você vê a fila/)).toBeVisible();
  for (const b of await page.getByRole("button", { name: "aprovar" }).all()) await expect(b).toBeDisabled();
});

test("painel de exemplo: todas as telas abrem, sem rolagem lateral e sem violações sérias de acessibilidade", async ({ page }) => {
  await page.goto("/admin/demo");
  for (const u of ["/admin/corredores", "/admin/lgpd", "/admin/assessorias", "/admin/empresas", "/admin/pedidos?fila=decididos", "/admin/corridas", "/admin/corridas/nova", "/admin/corridas/importar", "/admin/corridas/importacoes", "/admin/corridas/guia", "/admin/corridas/fontes", "/admin/qualidade", "/admin/qualidade?aba=conflitos", "/admin/qualidade?aba=ranking", "/admin/equipe", "/admin/atividades", "/admin/provas", "/admin/corridas/marcas"]) {
    const r = await page.goto(u);
    expect(r?.status(), u).toBe(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), u).toBe(true);
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${u} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});
