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
  if (done) return;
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
