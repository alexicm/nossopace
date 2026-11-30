import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("guia 2026: 20 provas por distância, filtro por estado, sem datas inventadas e axe ok", async ({ page }) => {
  await page.goto("/eventos");
  const panel = page.getByRole("tabpanel");
  await expect(panel.locator("ol > li")).toHaveCount(20);
  await expect(panel.locator("ol > li").first()).toContainText("Maratona Int. de Porto Alegre");
  await page.getByRole("tab", { name: "5 km" }).click();
  await expect(panel.locator("ol > li").first()).toContainText("5K da Maratona do Rio");
  await page.getByLabel("estado").selectOption("SP");
  const sp = await panel.locator("ol > li").count();
  expect(sp).toBeGreaterThan(0);
  for (const t of await panel.locator("ol > li").allInnerTexts()) expect(t).toMatch(/· SP/);
  await expect(panel).toContainText("data a confirmar");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const axe = await new AxeBuilder({ page }).include("section[aria-labelledby=guide-title]").analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
