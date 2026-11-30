import { defineConfig, devices } from "@playwright/test";

/** E2E + QA visual. Usa o servidor já rodando em :3800 (ou sobe um). Dados de teste são fictícios (FIXTURE). */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "../../data/qa/test-results",
  use: { baseURL: "http://localhost:3800", trace: "retain-on-failure" },
  webServer: { command: "pnpm dev", url: "http://localhost:3800", reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
