import { describe, expect, it } from "vitest";
import { can, ROLES, type Action } from "./roles";

const ALL: Action[] = ["claims.review", "runners.manage", "lgpd.manage", "clubs.review", "leads.manage", "races.edit", "results.import", "results.publish", "quality.review", "ranking.publish", "marks.review", "sources.policy", "team.manage"];

describe("papéis do painel", () => {
  it("dono pode tudo", () => ALL.forEach((a) => expect(can("owner", a)).toBe(true)));
  it("administrador pode tudo menos a política das fontes", () => {
    ALL.forEach((a) => expect(can("admin", a)).toBe(a !== "sources.policy"));
  });
  it("operador de dados só mexe em dados", () => {
    expect(can("data_editor", "results.publish")).toBe(true);
    expect(can("data_editor", "claims.review")).toBe(false);
    expect(can("data_editor", "team.manage")).toBe(false);
  });
  it("atendimento só mexe em pessoas", () => {
    expect(can("reviewer", "clubs.review")).toBe(true);
    expect(can("reviewer", "results.publish")).toBe(false);
  });
  it("só leitura e painel de exemplo nunca gravam", () => {
    ALL.forEach((a) => { expect(can("viewer", a)).toBe(false); expect(can("demo", a)).toBe(false); });
    expect(can(null, "claims.review")).toBe(false);
  });
  it("lista de papéis bate com admin_permissions", () => expect([...ROLES]).toEqual(["owner", "admin", "data_editor", "reviewer", "viewer"]));
});
