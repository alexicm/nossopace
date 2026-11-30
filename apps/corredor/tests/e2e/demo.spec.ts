import { test, expect } from "@playwright/test";

test("perfil de demonstração: cada visitante entra num perfil simulado, com aviso, fora do ranking", async ({ page }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/minha-conta$/);
  await expect(page.getByRole("status").filter({ hasText: "demonstração" })).toContainText("fictícios");
  await expect(page.getByText("marina duarte", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Simulação · Maratona do Guaíba").first()).toBeVisible();
  // provas simuladas nunca aparecem no ranking nacional
  await page.goto("/ranking");
  await expect(page.getByText("Simulação ·")).toHaveCount(0);
});
