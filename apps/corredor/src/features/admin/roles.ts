/**
 * Papéis da equipe e o que cada um pode fazer. Matriz ÚNICA, usada nas telas (botões) e no servidor (ações).
 * "demo" é o painel de exemplo do link público: só olha, nunca grava.
 */
export const ROLES = ["owner", "admin", "data_editor", "reviewer", "viewer"] as const;
export type StaffRole = (typeof ROLES)[number] | "demo";

export const ROLE_LABEL: Record<StaffRole, string> = {
  owner: "dono",
  admin: "administrador",
  data_editor: "operador de dados",
  reviewer: "atendimento",
  viewer: "só leitura",
  demo: "painel de exemplo",
};

export const ROLE_HINT: Record<Exclude<StaffRole, "demo">, string> = {
  owner: "Tudo, inclusive equipe e política das fontes de dados.",
  admin: "Tudo, menos mudar a política das fontes de dados.",
  data_editor: "Corridas, resultados, qualidade e ranking.",
  reviewer: "Corredores, pedidos, LGPD, assessorias e empresas.",
  viewer: "Vê tudo, não muda nada.",
};

export type Action =
  | "claims.review" | "runners.manage" | "lgpd.manage" | "clubs.review" | "leads.manage"
  | "races.edit" | "results.import" | "results.publish" | "quality.review" | "ranking.publish"
  | "marks.review" | "sources.policy" | "team.manage";

const DATA: Action[] = ["races.edit", "results.import", "results.publish", "quality.review", "ranking.publish", "marks.review"];
const PEOPLE: Action[] = ["claims.review", "runners.manage", "lgpd.manage", "clubs.review", "leads.manage", "marks.review"];

const MATRIX: Record<StaffRole, ReadonlySet<Action>> = {
  owner: new Set<Action>([...DATA, ...PEOPLE, "sources.policy", "team.manage"]),
  admin: new Set<Action>([...DATA, ...PEOPLE, "team.manage"]),
  data_editor: new Set<Action>(DATA),
  reviewer: new Set<Action>(PEOPLE),
  viewer: new Set<Action>(),
  demo: new Set<Action>(),
};

export const can = (role: StaffRole | null | undefined, action: Action) => !!role && MATRIX[role].has(action);
export const isRole = (v: string): v is (typeof ROLES)[number] => (ROLES as readonly string[]).includes(v);
