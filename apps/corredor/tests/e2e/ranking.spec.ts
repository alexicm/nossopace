/** Ranking nacional: filtros pela URL, classes separadas, comparação de tempo, página da prova, overflow e acessibilidade. */
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PROVA = "/ranking/provas/maratona-em-movimento-goiania/2025";

test("ranking: filtros na URL, posições e snapshot reproduzível", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto("/ranking?d=21k&s=F#ranking");
  await expect(page.getByRole("heading", { name: "quem foi mais rápido.", exact: true })).toBeVisible();
  const first = page.locator("#ranking tbody tr").first();
  await expect(first.locator("td").first()).toHaveText(/^1=?$/);
  const hash1 = await page.locator("text=/saída [0-9a-f]{16}/").textContent();
  await page.reload();
  expect(await page.locator("text=/saída [0-9a-f]{16}/").textContent()).toBe(hash1); // mesmo dado + mesma regra = mesmo hash
  await page.locator("#ranking form").getByLabel("idade").selectOption({ index: 1 });
  await page.getByRole("button", { name: "filtrar" }).click();
  await expect(page).toHaveURL(/fe=/);
  // classe paralímpica é outro ranking
  await page.getByRole("link", { name: "paralímpico" }).click();
  await expect(page).toHaveURL(/cls=para/);
  await expect(page.getByText(/ranking · meia maratona · feminino · paralímpico/i)).toBeVisible();
});

test("compare seu tempo: percentil determinístico", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto("/ranking?d=42k&s=M#comparar");
  const form = page.locator("#comparar form");
  await form.getByLabel("horas", { exact: true }).fill("3");
  await form.getByLabel("min", { exact: true }).fill("30");
  await form.getByLabel("seg", { exact: true }).fill("00");
  await form.getByRole("button", { name: /ver meu lugar/ }).click();
  await expect(page.getByText(/você chega na frente de [\d.,]+ em cada 100 corredores/)).toBeVisible();
  await expect(page.getByText(/não com o brasil inteiro/)).toBeVisible();
});

test("página da prova: modalidades, filtro e sem número de peito público", async ({ page }) => {
  await page.goto(`${PROVA}?m=21K&s=M`);
  await expect(page.getByRole("heading", { name: /resultados por distância/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /resultado · 21K/ })).toBeVisible();
  await expect(page.locator("thead")).not.toContainText(/número|peito|bib/i);
  await page.getByLabel("Pesquisar na listagem").fill("silva");
  await page.getByRole("button", { name: "filtrar" }).click();
  await expect(page).toHaveURL(/q=silva/);
});

test("sem rolagem lateral e axe ok nas páginas de ranking", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  for (const u of ["/ranking?d=42k&s=M", PROVA]) {
    for (const w of [320, 390, 1440]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(u);
      expect(await page.evaluate(() => { window.scrollTo(600, 0); return window.scrollX; }), `${u} @${w}`).toBe(0);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`), u).toEqual([]);
  }
});
