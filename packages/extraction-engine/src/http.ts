import type { SourcePolicy } from "@trb/shared";
import { assertSafeUrl, type Resolver } from "./net-guard";

export const USER_AGENT = "TopResultsBR-DataBot/0.1 (+https://github.com/; coleta de baixa frequencia; respeita robots.txt)";

export class SourceBlockedError extends Error {
  constructor(public readonly sourceId: string, public readonly reason: string) {
    super(`Fonte ${sourceId} bloqueada para coleta automatizada: ${reason}`);
    this.name = "SourceBlockedError";
  }
}
export class CircuitOpenError extends Error {
  constructor(sourceId: string, until: number) {
    super(`Circuit breaker aberto para ${sourceId} até ${new Date(until).toISOString()}`);
    this.name = "CircuitOpenError";
  }
}
export class RobotsDisallowedError extends Error {
  constructor(url: string) {
    super(`robots.txt não permite ${url}`);
    this.name = "RobotsDisallowedError";
  }
}
export class HttpError extends Error {
  constructor(public readonly status: number, url: string) {
    super(`HTTP ${status} em ${url}`);
    this.name = "HttpError";
  }
}

export interface SourceAccessPolicy {
  sourceId: string;
  policy: SourcePolicy;
  reason?: string | null;
  minIntervalMs: number;
}

export interface FetchResult {
  url: string;
  status: number;
  contentType: string | null;
  body: Uint8Array;
  text(): string;
}

export interface FetcherOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  breakerThreshold?: number;
  breakerCooldownMs?: number;
  respectRobots?: boolean;
  /** Injeções para teste. */
  fetchImpl?: typeof fetch;
  resolver?: Resolver;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

/**
 * Cliente HTTP de coleta. TODA requisição a fonte externa passa por aqui:
 * política da fonte → circuit breaker → SSRF → robots.txt → ritmo mínimo → retry com backoff.
 */
export class PoliteFetcher {
  private lastRequestAt = new Map<string, number>();
  private failures = new Map<string, number>();
  private openUntil = new Map<string, number>();
  private robotsCache = new Map<string, RobotsRules>();
  private readonly o: Required<Omit<FetcherOptions, "resolver">> & { resolver?: Resolver };

  constructor(opts: FetcherOptions = {}) {
    this.o = {
      maxBytes: opts.maxBytes ?? 25 * 1024 * 1024,
      timeoutMs: opts.timeoutMs ?? 30_000,
      maxRetries: opts.maxRetries ?? 3,
      baseBackoffMs: opts.baseBackoffMs ?? 1_000,
      breakerThreshold: opts.breakerThreshold ?? 5,
      breakerCooldownMs: opts.breakerCooldownMs ?? 5 * 60_000,
      respectRobots: opts.respectRobots ?? true,
      fetchImpl: opts.fetchImpl ?? fetch,
      resolver: opts.resolver,
      sleep: opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
      now: opts.now ?? Date.now,
    };
  }

  async get(rawUrl: string, policy: SourceAccessPolicy, signal?: AbortSignal): Promise<FetchResult> {
    if (policy.policy !== "ALLOWED" && policy.policy !== "LICENSED") {
      throw new SourceBlockedError(policy.sourceId, policy.reason ?? `política ${policy.policy}`);
    }
    const open = this.openUntil.get(policy.sourceId);
    if (open && open > this.o.now()) throw new CircuitOpenError(policy.sourceId, open);

    const url = await assertSafeUrl(rawUrl, this.o.resolver);
    if (this.o.respectRobots && !(await this.robotsAllows(url, policy, signal))) throw new RobotsDisallowedError(url.href);

    let attempt = 0;
    for (;;) {
      await this.pace(url.host, policy.minIntervalMs);
      try {
        const res = await this.fetchFollowingRedirects(url, signal);
        if (res.status === 429 || res.status >= 500) throw new HttpError(res.status, url.href);
        if (res.status >= 400) {
          // 4xx (exceto 429) não é transitório: não tenta de novo.
          this.recordFailure(policy.sourceId);
          throw new HttpError(res.status, url.href);
        }
        this.failures.set(policy.sourceId, 0);
        return res;
      } catch (err) {
        if (signal?.aborted) throw err;
        const retriable = !(err instanceof HttpError) || err.status === 429 || err.status >= 500;
        if (!retriable) throw err;
        attempt++;
        if (attempt > this.o.maxRetries) {
          this.recordFailure(policy.sourceId);
          throw err;
        }
        const backoff = this.o.baseBackoffMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 250);
        await this.o.sleep(backoff);
      }
    }
  }

  private recordFailure(sourceId: string) {
    const n = (this.failures.get(sourceId) ?? 0) + 1;
    this.failures.set(sourceId, n);
    if (n >= this.o.breakerThreshold) {
      this.openUntil.set(sourceId, this.o.now() + this.o.breakerCooldownMs);
      this.failures.set(sourceId, 0);
    }
  }

  private async pace(host: string, minIntervalMs: number) {
    const last = this.lastRequestAt.get(host);
    const now = this.o.now();
    if (last !== undefined && now - last < minIntervalMs) await this.o.sleep(minIntervalMs - (now - last));
    this.lastRequestAt.set(host, this.o.now());
  }

  private async fetchFollowingRedirects(start: URL, signal?: AbortSignal): Promise<FetchResult> {
    let url = start;
    for (let hop = 0; hop <= 5; hop++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(new Error("timeout")), this.o.timeoutMs);
      const onAbort = () => ctrl.abort(signal?.reason);
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const res = await this.o.fetchImpl(url.href, {
          redirect: "manual",
          signal: ctrl.signal,
          headers: { "user-agent": USER_AGENT, accept: "text/html,application/json,application/pdf,text/csv,*/*;q=0.5" },
        });
        if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
          url = await assertSafeUrl(new URL(res.headers.get("location")!, url).href, this.o.resolver);
          continue;
        }
        const body = await readLimited(res, this.o.maxBytes);
        return {
          url: url.href,
          status: res.status,
          contentType: res.headers.get("content-type"),
          body,
          text: () => new TextDecoder("utf-8").decode(body),
        };
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error("redirecionamentos demais");
  }

  private async robotsAllows(url: URL, policy: SourceAccessPolicy, signal?: AbortSignal): Promise<boolean> {
    let rules = this.robotsCache.get(url.origin);
    if (!rules) {
      try {
        await this.pace(url.host, policy.minIntervalMs);
        const res = await this.fetchFollowingRedirects(new URL("/robots.txt", url.origin), signal);
        const isText = (res.contentType ?? "").includes("text/plain");
        // 4xx/5xx ou HTML no lugar do robots => sem regras (prática usual dos crawlers).
        rules = res.status === 200 && isText ? parseRobots(res.text()) : { disallow: [], allow: [] };
      } catch {
        rules = { disallow: [], allow: [] };
      }
      this.robotsCache.set(url.origin, rules);
    }
    return robotsAllowsPath(rules, url.pathname + url.search);
  }
}

async function readLimited(res: Response, maxBytes: number): Promise<Uint8Array> {
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new Error(`resposta maior que o limite (${len} > ${maxBytes})`);
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`resposta maior que o limite (${maxBytes} bytes)`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

export interface RobotsRules {
  disallow: string[];
  allow: string[];
}

/** Parser simples de robots.txt: grupos "*" e o nosso agente. */
export function parseRobots(txt: string, agentToken = "topresultsbr"): RobotsRules {
  const groups: Array<{ agents: string[]; allow: string[]; disallow: string[] }> = [];
  let cur: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const line of txt.split(/\r?\n/)) {
    const clean = line.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(clean);
    if (!m) continue;
    const field = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (field === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], allow: [], disallow: [] };
        groups.push(cur);
      }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (!cur) continue;
      if (field === "disallow" && value) cur.disallow.push(value);
      if (field === "allow" && value) cur.allow.push(value);
    }
  }
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && agentToken.includes(a.replace(/\*$/, ""))));
  const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  return { disallow: chosen.flatMap((g) => g.disallow), allow: chosen.flatMap((g) => g.allow) };
}

export function robotsAllowsPath(rules: RobotsRules, path: string): boolean {
  const match = (pattern: string) => {
    const re = new RegExp("^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    return re.test(path);
  };
  const longest = (list: string[]) => list.filter(match).reduce((m, p) => Math.max(m, p.length), -1);
  const d = longest(rules.disallow);
  const a = longest(rules.allow);
  return d < 0 || a >= d;
}
