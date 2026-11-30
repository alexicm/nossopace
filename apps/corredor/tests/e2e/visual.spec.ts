/** QA visual: screenshots reais em várias larguras, overflow horizontal e acessibilidade (axe). */
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WIDTHS = [320, 375, 390, 430, 768, 1024, 1440, 1920];

test("landing sem overflow horizontal em todas as larguras + screenshots", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto("/");
    await page.waitForTimeout(1800);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `overflow em ${w}px`).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `../../data/qa/landing-${w}-hero.png` });
    if (w === 390 || w === 1440) await page.screenshot({ path: `../../data/qa/landing-${w}-full.png`, fullPage: true });
  }
});

test("hero legível e CTA acessível desde o início (sem esperar animação)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /o pace é seu/ })).toBeVisible({ timeout: 3000 });
  await expect(page.getByRole("link", { name: /Crie seu Pace ID gratuito/ }).first()).toBeVisible();
});

test("movimento reduzido: conteúdo completo e estático", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.screenshot({ path: "../../data/qa/landing-reduced-motion.png", fullPage: true });
  await ctx.close();
});

for (const path of ["/", "/cadastro", "/entrar", "/privacidade"]) {
  test(`axe: ${path} sem violações sérias`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForTimeout(800);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} nós — ${v.nodes[0]?.target}`)).toEqual([]);
  });
}
