import type { Db } from "@trb/database";

/**
 * DADOS SIMULADOS para o site inteiro (link público de demonstração).
 * Provas "Simulação · ..." nas 5 regiões, ~2 mil resultados com nomes inventados.
 * Determinístico (semente fixa): toda instância gera exatamente os mesmos dados, então o ranking é igual para todos.
 * Ligado só com SIMULATED_DATA=1. Nada disso é resultado real.
 */
export const SIMULATED_DATA = process.env.SIMULATED_DATA === "1";

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const F = ["Ana", "Maria", "Juliana", "Fernanda", "Camila", "Patrícia", "Aline", "Bruna", "Larissa", "Daniela", "Raquel", "Tatiane", "Jéssica", "Luana", "Priscila", "Renata", "Simone", "Vanessa", "Débora", "Kátia", "Joana", "Lúcia", "Rosana", "Elaine", "Thaís", "Gabriela", "Natália", "Mirela", "Iara", "Jaqueline"];
const M = ["João", "José", "Carlos", "Paulo", "Lucas", "Marcos", "Rafael", "Bruno", "Felipe", "Rodrigo", "André", "Thiago", "Diego", "Leandro", "Fábio", "Gustavo", "Ricardo", "Anderson", "Márcio", "Edson", "Wellington", "Cícero", "Raimundo", "Francisco", "Antônio", "Sérgio", "Vinícius", "Igor", "Davi", "Renan"];
const S = ["Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Ferreira", "Almeida", "Nascimento", "Araújo", "Ribeiro", "Carvalho", "Gomes", "Martins", "Rocha", "Barbosa", "Cardoso", "Teixeira", "Moura", "Cavalcanti", "Freitas", "Monteiro", "Batista", "Farias", "Pinheiro", "Queiroz", "Bezerra", "Matos", "Siqueira"];
const TEAMS = ["Assessoria Passo Certo", "Turma do Asfalto", "Corre Comunidade", "Pé na Pista", "Equipe Ritmo Bom", "Clube do Amanhecer", "Fôlego Running", "Galera da Orla"];
const CITIES: Record<string, [string, string][]> = {
  Norte: [["Belém", "PA"], ["Manaus", "AM"], ["Palmas", "TO"], ["Macapá", "AP"], ["Porto Velho", "RO"], ["Rio Branco", "AC"], ["Boa Vista", "RR"]],
  Nordeste: [["Fortaleza", "CE"], ["Salvador", "BA"], ["Recife", "PE"], ["São Luís", "MA"], ["Teresina", "PI"], ["Natal", "RN"], ["João Pessoa", "PB"], ["Maceió", "AL"], ["Aracaju", "SE"]],
  "Centro-Oeste": [["Goiânia", "GO"], ["Brasília", "DF"], ["Campo Grande", "MS"], ["Cuiabá", "MT"]],
  Sudeste: [["São Paulo", "SP"], ["Rio de Janeiro", "RJ"], ["Belo Horizonte", "MG"], ["Vitória", "ES"], ["Campinas", "SP"]],
  Sul: [["Porto Alegre", "RS"], ["Curitiba", "PR"], ["Florianópolis", "SC"], ["Londrina", "PR"]],
};
const DIST = {
  "5K": { mm: 5_000_000, label: "5 km", base: { F: 31, M: 27 }, spread: 0.32, best: { F: 17.2, M: 15.1 } },
  "10K": { mm: 10_000_000, label: "10 km", base: { F: 62, M: 54 }, spread: 0.3, best: { F: 35.5, M: 31.2 } },
  HALF_MARATHON: { mm: 21_097_500, label: "21 km", base: { F: 132, M: 116 }, spread: 0.28, best: { F: 78, M: 68 } },
  MARATHON: { mm: 42_195_000, label: "42 km", base: { F: 275, M: 245 }, spread: 0.25, best: { F: 168, M: 146 } },
} as const;
type Std = keyof typeof DIST;

const RACES: { slug: string; name: string; city: string; uf: string; region: keyof typeof CITIES; date: string; dists: [Std, number][] }[] = [
  { slug: "sim-corrida-de-belem", name: "Simulação · Corrida de Belém", city: "Belém", uf: "PA", region: "Norte", date: "2026-04-12", dists: [["5K", 180], ["10K", 160]] },
  { slug: "sim-corrida-de-manaus", name: "Simulação · Corrida de Manaus", city: "Manaus", uf: "AM", region: "Norte", date: "2026-08-23", dists: [["5K", 140], ["10K", 120]] },
  { slug: "sim-meia-de-fortaleza", name: "Simulação · Meia de Fortaleza", city: "Fortaleza", uf: "CE", region: "Nordeste", date: "2026-05-24", dists: [["HALF_MARATHON", 190], ["5K", 150]] },
  { slug: "sim-meia-de-salvador", name: "Simulação · Meia de Salvador", city: "Salvador", uf: "BA", region: "Nordeste", date: "2026-09-13", dists: [["HALF_MARATHON", 170], ["5K", 120]] },
  { slug: "sim-10k-de-goiania", name: "Simulação · 10K de Goiânia", city: "Goiânia", uf: "GO", region: "Centro-Oeste", date: "2026-03-15", dists: [["10K", 200]] },
  { slug: "sim-corrida-de-sao-paulo", name: "Simulação · Corrida de São Paulo", city: "São Paulo", uf: "SP", region: "Sudeste", date: "2026-07-05", dists: [["10K", 220], ["5K", 160]] },
  { slug: "sim-maratona-das-gerais", name: "Simulação · Maratona das Gerais", city: "Belo Horizonte", uf: "MG", region: "Sudeste", date: "2026-06-21", dists: [["MARATHON", 130], ["HALF_MARATHON", 120]] },
  { slug: "sim-maratona-do-sul", name: "Simulação · Maratona do Sul", city: "Porto Alegre", uf: "RS", region: "Sul", date: "2026-06-07", dists: [["MARATHON", 150], ["10K", 170]] },
];

const ageGroup = (age: number) => (age < 20 ? "18-19" : `${Math.floor(age / 5) * 5}-${Math.floor(age / 5) * 5 + 4}`);
const key = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export async function seedSimulation(d: Db): Promise<void> {
  if (!SIMULATED_DATA) return;
  const [done] = await d.query(`select 1 from race_events where slug = $1`, [RACES.at(-1)!.slug]);
  if (!done) await seedRaces(d);
  await seedPanel(d);
}

async function seedRaces(d: Db) {
  const r = rng(20270101);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
  for (const race of RACES) {
    await d.transaction(async (tx) => {
      const [ev] = await tx.query<{ id: string }>(`insert into race_events (slug, name, city, state) values ($1,$2,$3,$4) on conflict (slug) do update set name = excluded.name returning id`, [race.slug, race.name, race.city, race.uf]);
      const [ed] = await tx.query<{ id: string }>(
        `insert into race_editions (event_id, year, event_date, city, state, timing_company, status, published) values ($1,$2,$3,$4,$5,'Simulação','RESULTS_AVAILABLE',true) returning id`,
        [ev!.id, Number(race.date.slice(0, 4)), race.date, race.city, race.uf]);
      for (const [std, n] of race.dists) {
        const def = DIST[std];
        const [dist] = await tx.query<{ id: string }>(`insert into race_distances (edition_id, source_key, label, declared_distance_mm, standard_distance) values ($1,$2,$3,$4,$5) returning id`, [ed!.id, std, def.label, def.mm, std]);
        await tx.query(`insert into course_certifications (distance_id, status, certifying_body, notes) values ($1,'CERTIFIED','Simulação','percurso simulado')`, [dist!.id]);
        const people = Array.from({ length: n }, (_, i) => {
          const sex = r() < 0.44 ? "F" : "M";
          const name = `${pick(sex === "F" ? F : M)} ${pick(S)} ${pick(S)}`;
          const age = 18 + Math.floor(Math.pow(r(), 1.3) * 52);
          const local = r() < 0.7 ? [race.city, race.uf] : pick(Object.values(CITIES).flat());
          const z = (r() + r() + r() - 1.5) * 1.6; // ~normal
          let min = def.base[sex] * Math.exp(z * def.spread) * (1 + Math.max(0, age - 40) * 0.006);
          min = Math.max(def.best[sex] * (1 + r() * 0.06), min);
          const net = Math.round(min * 60_000);
          const gross = net + Math.round(r() * 90_000);
          return { i, sex, name, age, city: local[0], uf: local[1], team: r() < 0.45 ? pick(TEAMS) : null, net, gross, dnf: r() < 0.03 };
        });
        const fin = people.filter((p) => !p.dnf).sort((a, b) => a.net - b.net);
        const overall = new Map(fin.map((p, k) => [p.i, k + 1]));
        const gpos = new Map<number, number>();
        (["F", "M"] as const).forEach((s) => fin.filter((p) => p.sex === s).forEach((p, k) => gpos.set(p.i, k + 1)));
        const vals: unknown[] = [];
        const rows = people.map((p, k) => {
          const b = k * 21;
          vals.push(ed!.id, dist!.id, `sim-${race.slug}-${std}-${p.i}`, p.name, p.name.toUpperCase(), key(p.name), String(1000 + p.i), p.sex,
            `${p.sex === "F" ? "Feminino" : "Masculino"} ${ageGroup(p.age)}`, ageGroup(p.age), p.age, p.city, p.uf, p.team,
            p.dnf ? null : p.gross, p.dnf ? null : p.net, p.dnf ? "DNF" : "FINISHED", overall.get(p.i) ?? null, gpos.get(p.i) ?? null, !p.dnf, `${race.slug}-${p.i}`);
          return `($${b + 1},$${b + 2},'manual_upload',$${b + 3},$${b + 5},$${b + 4},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12},$${b + 13},$${b + 14},$${b + 15},$${b + 16},$${b + 15},$${b + 17},$${b + 18},$${b + 19},$${b + 20},'OPEN','GENERAL','CERTIFIED','VALIDATED','VALIDATED','https://nossopace.vercel.app/simulacao',$${b + 21},$${b + 21},'simulacao','1',now())`;
        });
        await tx.query(
          `insert into race_results (edition_id, distance_id, source_id, natural_key, original_athlete_name, normalized_athlete_name, athlete_name_key, bib_number, competitive_sex,
             original_category, age_group, age_at_event, athlete_city, athlete_state, original_team_name, gross_time_ms, net_time_ms, official_time_ms, finish_status,
             overall_rank, gender_rank, ranking_eligible, sport_class, division, course_verification_status, source_verification_status, result_verification_status,
             source_url, source_record_hash, content_hash, adapter_id, adapter_version, extracted_at)
           values ${rows.join(",")}`, vals);
      }
    });
  }
}

// Peso aproximado de cada UF nos cadastros simulados (mais gente onde há mais corredores).
const UF_WEIGHT: [string, string, number][] = [
  ["SP", "São Paulo", 22], ["RJ", "Rio de Janeiro", 10], ["MG", "Belo Horizonte", 9], ["RS", "Porto Alegre", 6], ["PR", "Curitiba", 6], ["BA", "Salvador", 6],
  ["SC", "Florianópolis", 4], ["PE", "Recife", 4], ["CE", "Fortaleza", 4], ["GO", "Goiânia", 4], ["DF", "Brasília", 4], ["PA", "Belém", 3], ["ES", "Vitória", 2],
  ["AM", "Manaus", 2], ["MA", "São Luís", 2], ["PB", "João Pessoa", 2], ["RN", "Natal", 2], ["MT", "Cuiabá", 2], ["MS", "Campo Grande", 2], ["AL", "Maceió", 1],
  ["PI", "Teresina", 1], ["SE", "Aracaju", 1], ["TO", "Palmas", 1], ["RO", "Porto Velho", 1], ["AP", "Macapá", 1], ["AC", "Rio Branco", 1], ["RR", "Boa Vista", 1],
];
const REGION_OF: Record<string, string> = { AC: "Norte", AM: "Norte", AP: "Norte", PA: "Norte", RO: "Norte", RR: "Norte", TO: "Norte", AL: "Nordeste", BA: "Nordeste", CE: "Nordeste", MA: "Nordeste", PB: "Nordeste", PE: "Nordeste", PI: "Nordeste", RN: "Nordeste", SE: "Nordeste", DF: "Centro-Oeste", GO: "Centro-Oeste", MS: "Centro-Oeste", MT: "Centro-Oeste", ES: "Sudeste", MG: "Sudeste", RJ: "Sudeste", SP: "Sudeste", PR: "Sul", RS: "Sul", SC: "Sul" };

/** Dados simulados do PAINEL (cadastros, pedidos, LGPD, assessorias, empresas, buscas). E-mails @simulacao.invalid. */
async function seedPanel(d: Db) {
  const [done] = await d.query(`select 1 from profiles where email like '%@simulacao.invalid' limit 1`);
  if (done) return;
  const r = rng(20270202);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
  const totalW = UF_WEIGHT.reduce((a, b) => a + b[2], 0);
  const pickUf = () => { let x = r() * totalW; for (const u of UF_WEIGHT) { x -= u[2]; if (x <= 0) return u; } return UF_WEIGHT[0]!; };
  const UTM = ["instagram", "instagram", "instagram", "whatsapp", "whatsapp", "direto", "direto", "assessoria", "google", "tiktok"];
  const completed: { athleteId: string; profileId: string; name: string }[] = [];

  await d.transaction(async (tx) => {
    for (let i = 0; i < 420; i++) {
      const sex = r() < 0.5 ? "F" : "M";
      const name = `${pick(sex === "F" ? F : M)} ${pick(S)}`;
      const [uf, city] = pickUf();
      const daysAgo = Math.floor(Math.pow(r(), 0.6) * 30); // mais cadastros nos dias recentes
      const created = `now() - interval '${daysAgo} days' - interval '${Math.floor(r() * 1400)} minutes'`;
      const step = r() < 0.72 ? 7 : 1 + Math.floor(r() * 6);
      const [a] = await tx.query<{ id: string }>(
        `insert into athletes (display_name, name_key, sex, state, city, verification_status, indexable, slug) values ($1,$2,$3,$4,$5,'PENDING',false,$6) returning id`,
        [name, key(name), sex, uf, city, `sim-${i}-${key(name).replace(/[^a-z]+/g, "-")}`]);
      const [p] = await tx.query<{ id: string }>(
        `insert into profiles (email, email_verified_at, full_name, athlete_id, onboarding_step, status, acquisition, created_at)
         values ($1, now(), $2, $3, $4, $5, $6, ${created}) returning id`,
        [`sim-${i}@simulacao.invalid`, name, a!.id, step, step === 7 ? "ACTIVE" : "ONBOARDING", JSON.stringify({ utm_source: pick(UTM) })]);
      if (step >= 4) await tx.query(`insert into athlete_locations (athlete_id, city, uf, region, source) values ($1,$2,$3,$4,'manual')`, [a!.id, city, uf, REGION_OF[uf]]);
      if (step === 7) {
        await tx.query(`select public.issue_athlete_identity($1, $2)`, [a!.id, `sim-token-${i}-${Math.floor(r() * 1e9)}`]);
        await tx.query(`update athlete_identities set issued_at = (select created_at from profiles where id = $2) + interval '6 minutes' where athlete_id = $1`, [a!.id, p!.id]);
        await tx.query(`insert into privacy_preferences (athlete_id) values ($1) on conflict do nothing`, [a!.id]);
        completed.push({ athleteId: a!.id, profileId: p!.id, name });
      }
    }

    // Pedidos "é meu" sobre resultados simulados.
    const results = await tx.query<{ id: string; name: string }>(`select id, normalized_athlete_name name from race_results where natural_key like 'sim-%' and finish_status = 'FINISHED' order by natural_key limit 40`);
    const statuses = ["PENDING", "PENDING", "PENDING", "PENDING", "PENDING", "PENDING", "EVIDENCE_REQUESTED", "EVIDENCE_REQUESTED", "EVIDENCE_REQUESTED", "APPROVED", "APPROVED", "APPROVED", "APPROVED", "REJECTED"];
    for (let i = 0; i < statuses.length && i < results.length && i < completed.length; i++) {
      const c = completed[i * 7 % completed.length]!;
      const st = statuses[i]!;
      await tx.query(`insert into result_claims (athlete_id, result_id, status, evidence, reviewed_by, created_at) values ($1,$2,$3,$4,$5, now() - interval '${i} hours') on conflict do nothing`,
        [c.athleteId, results[i]!.id, st, JSON.stringify({ bib: String(1000 + i), bibMatch: i % 3 !== 0, nameSimilarity: 0.55 + (i % 5) * 0.1, simulacao: true }), st === "APPROVED" || st === "REJECTED" ? "simulacao" : null]);
      if (st === "APPROVED") await tx.query(`update race_results set athlete_id = $2, identity_verification_status = 'VALIDATED' where id = $1`, [results[i]!.id, c.athleteId]);
    }

    // Pedidos LGPD (referência = id da conta, nunca CPF).
    const lgpd: [string, string, number][] = [["removal", "OPEN", 2], ["access", "IN_REVIEW", 6], ["correction", "OPEN", 11], ["portability", "DONE", 20], ["opposition", "OPEN", 13]];
    for (const [i, [type, status, days]] of lgpd.entries()) {
      await tx.query(`insert into privacy_requests (request_type, status, subject_reference, description, created_at, resolved_at) values ($1,$2,$3,$4, now() - interval '${days} days', $5)`,
        [type, status, `profile:${completed[i * 11 % completed.length]!.profileId}`, "Pedido simulado para demonstração do painel.", status === "DONE" ? new Date().toISOString() : null]);
    }

    // Assessorias simuladas (sem CNPJ real: nada de número que possa ser de uma empresa de verdade).
    const clubs: [string, string, string, string, string, string, string][] = [
      ["Simulação · Assessoria Passo Certo", "ASSESSORIA", "SP", "São Paulo", "APROVADA", "CNPJ_VERIFICADO", "51-150"],
      ["Simulação · Turma do Asfalto", "GRUPO", "RJ", "Rio de Janeiro", "APROVADA", "APROVADA", "21-50"],
      ["Simulação · Corre Comunidade", "CLUBE", "PE", "Recife", "EM_ANALISE", "CADASTRADA", "151-500"],
      ["Simulação · Pé na Pista", "ASSESSORIA", "MG", "Belo Horizonte", "EM_ANALISE", "CADASTRADA", "21-50"],
      ["Simulação · Equipe Ritmo Bom", "ASSESSORIA", "RS", "Porto Alegre", "APROVADA", "CNPJ_VERIFICADO", "51-150"],
      ["Simulação · Clube do Amanhecer", "CLUBE", "GO", "Goiânia", "EM_ANALISE", "CADASTRADA", "1-20"],
      ["Simulação · Fôlego Running", "ASSESSORIA", "PA", "Belém", "EM_ANALISE", "CADASTRADA", "51-150"],
      ["Simulação · Galera da Orla", "GRUPO", "CE", "Fortaleza", "RECUSADA", "CADASTRADA", "21-50"],
    ];
    for (const [i, [name, kind, uf, city, status, level, range]] of clubs.entries()) {
      const owner = completed[(i * 13 + 5) % completed.length]!;
      const hasCnpj = level === "CNPJ_VERIFICADO" || i === 3;
      await tx.query(
        `insert into running_clubs (slug, owner_profile_id, name, kind, instagram, members_range, training_cities, contact_name, contact_role, contact_email, contact_phone, city, uf, cep,
           cnpj_status, cnpj_data, cnpj_checked_at, status, level, review_note, reviewed_by, reviewed_at, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'Fundador(a)',$9,'(00) 90000-0000',$10,$11,'00000000',$12,$13,$14,$15,$16,$17,$18,$19, now() - interval '${i * 3 + 1} days')`,
        [`sim-club-${i}`, owner.profileId, name, kind, `simulacao_${i}`, range, [city], owner.name, `sim-club-${i}@simulacao.invalid`, city, uf,
         hasCnpj ? "ATIVA" : null, hasCnpj ? JSON.stringify({ razao_social: `${name.replace("Simulação · ", "").toUpperCase()} LTDA (SIMULAÇÃO)`, situacao: "ATIVA", municipio: city, uf, atividade: "Atividades de condicionamento físico", simulado: true }) : null,
         hasCnpj ? new Date().toISOString() : null, status, level, status === "RECUSADA" ? "Simulação: Instagram não encontrado." : null, status === "EM_ANALISE" ? null : "simulacao", status === "EM_ANALISE" ? null : new Date().toISOString()]);
    }

    // Empresas simuladas.
    const leads: [string, string, string, string][] = [
      ["Simulação · Hidrata Mais", "parceria", "NEW", "51-200"], ["Simulação · Tênis Veloz", "parceria", "CONTACTED", "201-1000"],
      ["Simulação · Banco do Corredor", "parceria", "QUALIFIED", "1000+"], ["Simulação · Farmácia Saúde Já", "apoio_atletas", "NEW", "1000+"],
      ["Simulação · Academia Movimento", "parceria", "NEW", "11-50"], ["Simulação · Seguros Passo Firme", "apoio_atletas", "CONTACTED", "201-1000"],
      ["Simulação · Café da Largada", "parceria", "CLOSED", "11-50"], ["Simulação · Relógios Tempo Certo", "parceria", "NEW", "51-200"],
    ];
    for (const [i, [company, track, status, size]] of leads.entries()) {
      await tx.query(`insert into sponsor_leads (company, contact_name, email, company_size, interest, message, status, track, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8, now() - interval '${i * 2 + 1} days')`,
        [company, `${pick(F)} ${pick(S)}`, `contato-${i}@simulacao.invalid`, size, track === "parceria" ? ["patrocinio", "beneficios"] : ["apoio_atletas"], "Mensagem simulada para demonstração.", status, track]);
    }

    // Provas em destaque simuladas (ano e mês, com alcances diferentes).
    const y = new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0);
    const feats: [string, string, number | null, string, string | null, string | null, string | null, string[]][] = [
      ["Simulação · Circuito Nacional de 10 km", "ANO", null, "NACIONAL", null, null, null, ["5K", "10K"]],
      ["Simulação · Maratona do Nordeste", "ANO", null, "REGIONAL", "Nordeste", null, null, ["21K", "42K"]],
      ["Simulação · Meia do Pará", "MES", 3, "ESTADUAL", null, "PA", null, ["10K", "21K"]],
      ["Simulação · Corrida da Orla de Santos", "MES", 5, "MUNICIPAL", null, "SP", "Santos", ["5K", "10K"]],
      ["Simulação · Noturna de Goiânia", "MES", 8, "MUNICIPAL", null, "GO", "Goiânia", ["5K", "10K", "21K"]],
    ];
    for (const [title, hl, month, scope, region, uf, city, dists] of feats) {
      await tx.query(`insert into featured_races (title, highlight, year, month, scope, region, uf, city, distances, status, source, created_by, description) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PUBLICADA','manual','equipe@simulacao.invalid','Prova simulada para demonstração do painel.')`,
        [title, hl, y, month, scope, region, uf, city, dists]);
    }

    // Buscas e visitas ao ranking (só contagem).
    await tx.query(`insert into analytics_events (name, props, created_at)
      select case when g % 3 = 0 then 'ranking_search' else 'ranking_viewed' end, '{"simulacao":true}'::jsonb, now() - ((g % 30) || ' days')::interval - ((g * 37 % 1440) || ' minutes')::interval
        from generate_series(1, 1800) g`);
    await tx.query(`insert into audit_logs (actor_type, actor_id, action, entity_type, entity_id, created_at) values
      ('user','equipe@simulacao.invalid','claim.approved','race_result',null, now() - interval '3 hours'),
      ('user','equipe@simulacao.invalid','club.approve','running_club',null, now() - interval '1 day'),
      ('user','dados@simulacao.invalid','edition.publish','race_edition',null, now() - interval '2 days')`);
  });
}
