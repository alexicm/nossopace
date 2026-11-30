/** Testes de unidade: rede (SSRF, robots, retry, breaker), adapters, integridade e ranking. Dados FICTÍCIOS. */
import { describe, expect, it } from "vitest";
import {
  assertSafeUrl,
  HttpError,
  isPrivateAddress,
  parseRobots,
  PoliteFetcher,
  robotsAllowsPath,
  SourceBlockedError,
  type SourceAccessPolicy,
} from "@trb/extraction-engine";
import { decideEligibility, normalizeRecord, validateBatch, validateRecord, computeQualityScore } from "@trb/integrity-engine";
import { computeRanking, DEFAULT_RULES, type RankableResult } from "@trb/ranking-engine";
import { parseListing, parseSportTimerPdf, fileTableConfigSchema, parseTable } from "@trb/adapters";
import type { PdfLine } from "@trb/adapters";

const pub = async () => ["93.184.216.34"];
const policy: SourceAccessPolicy = { sourceId: "t", policy: "ALLOWED", minIntervalMs: 250 };

describe("segurança das URLs (SSRF)", () => {
  it.each(["http://127.0.0.1/", "http://169.254.169.254/latest/meta-data", "http://10.0.0.5/", "http://[::1]/", "http://localhost/", "file:///etc/passwd", "http://user:pw@exemplo.com/", "http://exemplo.com:8080/"])(
    "bloqueia %s", async (u) => {
      await expect(assertSafeUrl(u, pub)).rejects.toThrow();
    });
  it("bloqueia host que resolve para IP privado", async () => {
    await expect(assertSafeUrl("https://interno.exemplo.com/", async () => ["192.168.0.10"])).rejects.toThrow(/privado/);
  });
  it("aceita host público", async () => {
    await expect(assertSafeUrl("https://exemplo.com/x", pub)).resolves.toBeInstanceOf(URL);
  });
  it("classifica IPs", () => {
    expect(isPrivateAddress("100.64.1.1")).toBe(true);
    expect(isPrivateAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
  });
});

describe("robots.txt", () => {
  it("respeita Disallow e Allow mais específico", () => {
    const r = parseRobots("User-agent: *\nDisallow: /api/\nAllow: /api/publico\n\nUser-agent: OutroBot\nDisallow: /");
    expect(robotsAllowsPath(r, "/api/x")).toBe(false);
    expect(robotsAllowsPath(r, "/api/publico/1")).toBe(true);
    expect(robotsAllowsPath(r, "/resultados")).toBe(true);
  });
});

function fakeFetch(responses: Array<number | Error>, robots = "") {
  let i = 0;
  const calls: string[] = [];
  const impl = (async (url: string) => {
    calls.push(url);
    if (url.endsWith("/robots.txt")) return new Response(robots, { status: robots ? 200 : 404, headers: { "content-type": "text/plain" } });
    const r = responses[Math.min(i++, responses.length - 1)]!;
    if (r instanceof Error) throw r;
    return new Response("ok", { status: r, headers: { "content-type": "text/html" } });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe("cliente HTTP de coleta", () => {
  const base = { resolver: pub, sleep: async () => {}, baseBackoffMs: 1 };
  it("fonte bloqueada não faz requisição", async () => {
    const f = fakeFetch([200]);
    await expect(new PoliteFetcher({ ...base, fetchImpl: f.impl }).get("https://exemplo.com/x", { ...policy, policy: "BLOCKED" })).rejects.toBeInstanceOf(SourceBlockedError);
    expect(f.calls).toHaveLength(0);
  });
  it("retry com backoff em 503 e sucesso depois", async () => {
    const f = fakeFetch([503, 503, 200]);
    const r = await new PoliteFetcher({ ...base, fetchImpl: f.impl }).get("https://exemplo.com/x", policy);
    expect(r.status).toBe(200);
  });
  it("falha de rede repetida esgota retries", async () => {
    const f = fakeFetch([new Error("ECONNRESET")]);
    await expect(new PoliteFetcher({ ...base, fetchImpl: f.impl, maxRetries: 2 }).get("https://exemplo.com/x", policy)).rejects.toThrow("ECONNRESET");
  });
  it("404 não é repetido", async () => {
    const f = fakeFetch([404]);
    await expect(new PoliteFetcher({ ...base, fetchImpl: f.impl }).get("https://exemplo.com/x", policy)).rejects.toBeInstanceOf(HttpError);
    expect(f.calls.filter((c) => !c.endsWith("robots.txt"))).toHaveLength(1);
  });
  it("circuit breaker abre após falhas consecutivas", async () => {
    const f = fakeFetch([500]);
    const c = new PoliteFetcher({ ...base, fetchImpl: f.impl, maxRetries: 0, breakerThreshold: 2 });
    await expect(c.get("https://exemplo.com/a", policy)).rejects.toThrow();
    await expect(c.get("https://exemplo.com/b", policy)).rejects.toThrow();
    await expect(c.get("https://exemplo.com/c", policy)).rejects.toThrow(/Circuit breaker/);
  });
  it("robots.txt proibindo o caminho impede a coleta", async () => {
    const f = fakeFetch([200], "User-agent: *\nDisallow: /privado");
    await expect(new PoliteFetcher({ ...base, fetchImpl: f.impl }).get("https://exemplo.com/privado/1", policy)).rejects.toThrow(/robots/);
  });
});

const ctx = { sourceId: "t", eventKey: "e", editionKey: "2025", distanceKey: "42K", sourceUrl: "https://x", sourceRecordHash: "a".repeat(64), adapterId: "t", adapterVersion: "1", extractedAt: "2025-01-01T00:00:00Z" };
const norm = (m: Parameters<typeof normalizeRecord>[0], c = ctx) => {
  const o = normalizeRecord(m, c);
  if (!o.ok) throw new Error(o.error);
  return o.value;
};

describe("integridade", () => {
  it("tempo mais rápido que o recorde mundial vira BLOCKER e sai do ranking (caso ACD do benchmark)", () => {
    const r = norm({ athleteName: "FIXTURE Cadeirante Mal Classificado", category: "M3034", grossTime: "1:25:37", distanceLabel: "42K" });
    const issues = validateRecord(r);
    expect(issues.find((i) => i.ruleCode === "TIME_FASTER_THAN_WORLD_BEST")?.severity).toBe("BLOCKER");
    expect(decideEligibility(r, issues)).toMatchObject({ eligible: false, resultVerificationStatus: "UNDER_REVIEW" });
  });
  it("tempo ausente e DNF não são elegíveis", () => {
    const a = norm({ athleteName: "FIXTURE A", category: "F3034", status: "DNF", distanceLabel: "10K" }, { ...ctx, distanceKey: "10K" });
    expect(a.finishStatus).toBe("DNF");
    expect(decideEligibility(a, validateRecord(a)).eligible).toBe(false);
  });
  it("desclassificado fica registrado e inelegível", () => {
    const a = norm({ athleteName: "FIXTURE D", category: "F3034", status: "DSQ", grossTime: "0:45:00", distanceLabel: "10K" });
    expect(decideEligibility(a, validateRecord(a)).reasons).toContain("status:DSQ");
  });
  it("bruto e líquido preservados; líquido > bruto é erro", () => {
    const a = norm({ athleteName: "FIXTURE B", category: "M4044", grossTime: "3:10:00", netTime: "3:12:00", distanceLabel: "42K" });
    expect(a.grossTimeMs).toBe(11_400_000);
    expect(a.netTimeMs).toBe(11_520_000);
    expect(validateRecord(a).some((i) => i.ruleCode === "NET_GREATER_THAN_GROSS")).toBe(true);
  });
  it("peito duplicado com dados diferentes é sinalizado", () => {
    const a = norm({ athleteName: "FIXTURE X", bibNumber: "7", category: "M3034", grossTime: "0:40:00", distanceLabel: "10K" });
    const b = norm({ athleteName: "FIXTURE Y", bibNumber: "7", category: "M3034", grossTime: "0:41:00", distanceLabel: "10K" });
    expect(validateBatch([a, b]).some((i) => i.ruleCode === "DUPLICATE_BIB")).toBe(true);
  });
  it("quality score 0–100 com componentes", () => {
    const a = norm({ athleteName: "FIXTURE Q", bibNumber: "1", category: "M3034", grossTime: "0:40:00", overallRank: 1, distanceLabel: "10K" });
    const q = computeQualityScore([a], []);
    expect(q.score).toBeGreaterThan(0);
    expect(q.score).toBeLessThanOrEqual(100);
    expect(q.components.length).toBe(8);
  });
});

function rr(id: string, ms: number, extra: Partial<RankableResult> = {}): RankableResult {
  return { id, athleteId: null, displayName: `FIXTURE ${id}`, sex: "M", sportClass: "OPEN", standardDistance: "MARATHON", eventDate: "2025-06-01", editionId: "ed1", eventName: "FIXTURE Maratona", sourceId: "t", eligible: true, reasons: [], courseStatus: "UNKNOWN", times: { gross: ms }, ...extra };
}
const rule = DEFAULT_RULES.find((r) => r.id === "brasil-open-marathon-m")!;

describe("ranking", () => {
  it("é reproduzível e independente da ordem de entrada", () => {
    const data = [rr("a", 9_000_000), rr("b", 8_000_000), rr("c", 8_500_000)];
    const s1 = computeRanking(rule, data);
    const s2 = computeRanking(rule, [...data].reverse());
    expect(s1.outputHash).toBe(s2.outputHash);
    expect(s1.entries.map((e) => e.resultId)).toEqual(["b", "c", "a"]);
  });
  it("empates dividem posição (1, 2, 2, 4)", () => {
    const s = computeRanking(rule, [rr("a", 1), rr("b", 2), rr("c", 2), rr("d", 3)].map((x) => ({ ...x, times: { gross: 8_000_000 + Number(x.times.gross) } })));
    expect(s.entries.map((e) => e.position)).toEqual([1, 2, 2, 4]);
  });
  it("não mistura cadeirante, classe desconhecida ou outro sexo", () => {
    const s = computeRanking(rule, [rr("open", 8_000_000), rr("acd", 6_000_000, { sportClass: "WHEELCHAIR" }), rr("unk", 7_000_000, { sportClass: "UNKNOWN" }), rr("fem", 7_500_000, { sex: "F" })]);
    expect(s.entries.map((e) => e.resultId)).toEqual(["open"]);
    expect(s.exclusions.map((x) => x.reason)).toEqual(expect.arrayContaining(["classe:WHEELCHAIR", "classe:UNKNOWN"]));
  });
  it("percurso não certificado é excluído quando a regra exige", () => {
    const s = computeRanking({ ...rule, requireCertifiedCourse: true }, [rr("a", 8_000_000), rr("b", 8_100_000, { courseStatus: "CERTIFIED" })]);
    expect(s.entries.map((e) => e.resultId)).toEqual(["b"]);
  });
  it("melhor marca por atleta identificado", () => {
    const s = computeRanking(rule, [rr("a1", 9_000_000, { athleteId: "x" }), rr("a2", 8_800_000, { athleteId: "x" }), rr("b", 8_900_000)]);
    expect(s.entries.map((e) => e.resultId)).toEqual(["a2", "b"]);
  });
  it("reconstrução: mesmo dataset gera o mesmo hash; dado novo muda o hash", () => {
    const base = [rr("a", 9_000_000)];
    expect(computeRanking(rule, base).datasetHash).toBe(computeRanking(rule, base).datasetHash);
    expect(computeRanking(rule, [...base, rr("b", 8_000_000)]).datasetHash).not.toBe(computeRanking(rule, base).datasetHash);
  });
});

const L = (y: number, ...items: Array<[number, string]>): PdfLine => ({ page: 1, y, items: items.map(([x, s]) => ({ x, y, s })) });

describe("adapter Sport Timer (layout v1, linhas fictícias)", () => {
  const header = L(457, [42, "Col."], [87, "Atleta(s)"], [276, "Cidade"], [399, "Nr."], [422, "Voltas"], [458, "Tempo"], [495, "++"], [533, "Geral"], [558, "G. Sexo Vel/Pace"], [661, "Equipe / Patrocinio"]);
  const lines = [
    L(468, [39, "GERAL MASCULINA - 42K"]), header,
    L(447, [47, "1"], [62, "FIXTURE CORREDOR UM"], [276, "CIDADE TESTE - GO"], [401, "9001"], [428, "1 de 1"], [458, "02:30:00"], [543, "1"], [571, "1"], [634, "Equipe Fixture"]),
    L(298, [39, "M -30a34 42K"]), header,
    L(277, [47, "1"], [62, "FIXTURE CORREDOR UM"], [276, "CIDADE TESTE - GO"], [401, "9001"], [428, "1 de 1"], [458, "02:30:00"], [543, "1"], [571, "1"], [634, "Equipe Fixture"]),
    L(266, [47, "2"], [62, "FIXTURE CORREDOR DOIS"], [278, "- -"], [401, "9002"], [428, "1 de 1"], [458, "02:45:10"], [496, "00:15:10"], [543, "2"], [571, "2"], [634, "--"]),
  ];
  it("funde GERAL + categoria por peito e mantém a categoria específica", () => {
    const out = parseSportTimerPdf(lines);
    expect(out.records).toHaveLength(2);
    expect(out.records[0]).toMatchObject({ bib: "9001", category: "M -30a34 42K", categoryRank: "1", generalRank: "1", overall: "1" });
    expect(out.records[1]).toMatchObject({ bib: "9002", city: "- -", team: "--", time: "02:45:10" });
  });
  it("lê a lista pública de PDFs", () => {
    const html = `<a href="https://sporttimer.com.br/site/arquivos/resultados/x.pdf">31/08/2025 - 21K - 12ª FIXTURE Maratona - Cidade</a>`;
    expect(parseListing(html)[0]).toMatchObject({ date: "2025-08-31", title: "21K - 12ª FIXTURE Maratona - Cidade" });
  });
});

describe("adapter de arquivo (segundo adapter, sem mudar o motor)", () => {
  it("valida a configuração declarativa e lê CSV com ;", async () => {
    const cfg = fileTableConfigSchema.parse({
      kind: "file-table", configVersion: 1, format: "csv",
      event: { eventName: "FIXTURE Corrida", year: 2025 }, distance: { column: "Prova" },
      columns: { athleteName: "Nome", bibNumber: "Peito", grossTime: "Tempo Bruto", netTime: "Tempo Liquido", category: "Cat" },
      authorization: "FIXTURE arquivo de teste",
    });
    const csv = "Nome;Peito;Prova;Cat;Tempo Bruto;Tempo Liquido\nFIXTURE Ana;10;10K;F3034;00:50:10;00:49:58\n";
    const rows = await parseTable(new TextEncoder().encode(csv), cfg);
    expect(rows[0]).toMatchObject({ Nome: "FIXTURE Ana", "Tempo Liquido": "00:49:58" });
  });
  it("rejeita configuração sem autorização registrada", () => {
    expect(() => fileTableConfigSchema.parse({ kind: "file-table", configVersion: 1, format: "csv", event: { eventName: "x", year: 2025 }, distance: { fixed: "10K" }, columns: {} })).toThrow();
  });
});
