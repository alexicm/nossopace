/**
 * Jornada real do corredor contra o servidor local (banco PGlite, ViaCEP real).
 * Todos os dados são FICTÍCIOS: e-mails @exemplo.test e CPFs gerados válidos só matematicamente.
 */
import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";

function fakeCpf(seed: number): string {
  const base = String(100000000 + ((seed * 7919) % 899999999)).slice(0, 9).split("").map(Number);
  const dv = (arr: number[]) => { const s = arr.reduce((a, d, i) => a + d * (arr.length + 1 - i), 0); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(base); const d2 = dv([...base, d1]);
  return [...base, d1, d2].join("");
}

async function signUp(page: Page, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("seu e-mail").fill(email);
  await page.getByRole("button", { name: "Receber código" }).click();
  const status = page.getByRole("status");
  await expect(status).toContainText("código");
  const code = (await status.locator("strong").textContent())!.trim();
  await page.getByLabel(/código enviado/).fill(code);
  await page.getByRole("button", { name: "Confirmar" }).click();
}

test.describe.configure({ mode: "serial" });
const run = Date.now();
const cpf = fakeCpf(run % 100000);

test("jornada completa: cadastro → emissão → área pessoal → QR", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "jornada completa roda uma vez");
  await signUp(page, `fixture.${run}@exemplo.test`);
  await expect(page.getByRole("heading", { name: "sua conta." })).toBeVisible();
  await page.getByLabel("nome completo").fill("Fixture Corredora Teste");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("É preciso aceitar os termos")).toBeVisible();
  await page.locator("label[for=terms]").click();
  await page.locator("label[for=privacy]").click();
  await page.locator("label[for=adult]").click();
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: "sua identificação." })).toBeVisible();
  await page.getByLabel("CPF").fill("111.111.111-11");
  await page.getByLabel("data de nascimento").fill("1990-05-10");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText(/CPF inválido/)).toBeVisible();
  await page.getByLabel("CPF").fill(cpf);
  await page.getByLabel("nome esportivo (opcional)").fill("Fixture Teste");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: "de onde você corre." })).toBeVisible();
  await page.getByLabel("CEP").fill("00000-000");
  await expect(page.getByText(/CEP não encontrado|não respondeu/)).toBeVisible({ timeout: 15000 });
  await page.getByLabel("CEP").fill("70040-010");
  await expect(page.getByText(/brasília · df/i)).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: "sua fotografia." })).toBeVisible();
  await page.locator("input[type=file]").first().setInputFiles(resolve(process.cwd(), "tests/fixtures/foto-teste.png"));
  await page.getByRole("button", { name: "usar esta foto" }).click();

  await expect(page.getByRole("heading", { name: "seu perfil esportivo." })).toBeVisible();
  await page.getByRole("button", { name: "10 km" }).click();
  await page.getByRole("button", { name: "21 km" }).click();
  await page.getByRole("button", { name: "intermediário" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: "emissão." })).toBeVisible();
  await page.getByRole("button", { name: "Emitir minha identidade" }).click();
  await expect(page.getByRole("heading", { name: /agora, seu corre tem identidade/ })).toBeVisible({ timeout: 15000 });
  const card = page.getByRole("img", { name: /identidade esportiva de Fixture Teste, registro/ });
  await expect(card).toBeVisible();
  const reg = (await card.getAttribute("aria-label"))!.match(/registro (\d{2}-\d{6}-\d)/)![1]!;
  await page.screenshot({ path: "../../data/qa/emissao-desktop.png" });

  const png = await page.request.get("/api/identity/card?format=png");
  expect(png.status()).toBe(200);
  expect(png.headers()["content-type"]).toBe("image/png");
  const pdf = await page.request.get("/api/identity/card?format=pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  await page.getByRole("link", { name: "Visualizar minha identidade" }).click();
  await expect(page.getByRole("heading", { name: "meu pace id." })).toBeVisible();
  const verifyHref = await page.getByRole("link", { name: "abrir página de verificação" }).getAttribute("href");
  await page.goto(verifyHref!);
  await expect(page.getByText("pace id autêntico")).toBeVisible();
  await expect(page.getByText(reg)).toBeVisible();
  await expect(page.locator("body")).not.toContainText(cpf);

  // Arquivo privado: upload e listagem
  await page.goto("/minha-conta/arquivos");
  await page.locator("input[type=file]").setInputFiles({ name: "certificado-fixture.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF") });
  await expect(page.getByText("certificado-fixture.pdf")).toBeVisible();
  // Arquivo disfarçado (extensão PDF, conteúdo não-PDF) é recusado
  await page.locator("input[type=file]").setInputFiles({ name: "falso.pdf", mimeType: "application/pdf", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(page.getByText(/formato não aceito/)).toBeVisible();

  // Rotação do QR revoga o anterior
  await page.goto("/minha-conta/perfil");
  await page.getByRole("button", { name: "Gerar novo QR de verificação" }).click();
  await expect(page.getByText(/O anterior não funciona mais/)).toBeVisible();
  await page.goto(verifyHref!);
  await expect(page.getByText("não encontrada ou revogada")).toBeVisible();
});

test("CPF duplicado em outra conta é recusado", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await signUp(page, `fixture.dup.${run}@exemplo.test`);
  await page.getByLabel("nome completo").fill("Fixture Duplicada Teste");
  for (const id of ["terms", "privacy", "adult"]) await page.locator(`label[for=${id}]`).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("CPF").fill(cpf);
  await page.getByLabel("data de nascimento").fill("1985-01-01");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText(/já tem uma identidade/)).toBeVisible();
});

test("menor de 18 anos não conclui nesta fase", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await signUp(page, `fixture.menor.${run}@exemplo.test`);
  await page.getByLabel("nome completo").fill("Fixture Menor Teste");
  for (const id of ["terms", "privacy", "adult"]) await page.locator(`label[for=${id}]`).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("CPF").fill(fakeCpf((run % 100000) + 7));
  await page.getByLabel("data de nascimento").fill(`${new Date().getFullYear() - 15}-01-01`);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText(/maiores de 18 anos\./)).toBeVisible();
});

test("acesso indevido: área pessoal, foto e documentos exigem dono", async ({ page, request }) => {
  await page.goto("/minha-conta");
  await expect(page).toHaveURL(/\/entrar/);
  expect((await request.get("/api/identity/card?format=png")).status()).toBe(401);
  expect((await request.get("/api/documents/00000000-0000-0000-0000-000000000000")).status()).toBe(404);
  expect((await request.get("/api/photo/00000000-0000-0000-0000-000000000000")).status()).toBe(404);
  expect((await request.get("/admin")).status()).toBe(404);
  expect((await request.get("/api/cep/123")).status()).toBe(400);
});
