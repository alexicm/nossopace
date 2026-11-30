import { describe, expect, it } from "vitest";
import { bestMarks, computeBadges, type ValidatedResult } from "./badges";

const r = (km: number, time: string, date = "2025-08-31", finished = true): ValidatedResult => {
  const [h, m, s] = time.split(":").map(Number) as [number, number, number];
  return { resultId: `${km}-${time}`, distanceMm: Math.round(km * 1_000_000), timeMs: (h * 3600 + m * 60 + s) * 1000, timeBasis: "reported", eventName: "FIXTURE Prova", eventDate: date, finished };
};

describe("passaporte de conquistas", () => {
  it("sem resultado validado nada de corrida desbloqueia; fundador depende só da emissão", () => {
    const b = computeBadges([], { founderNumber: 7 });
    expect(b.filter((x) => x.unlocked).map((x) => x.id)).toEqual(["founder"]);
  });
  it("maratona sub 3h desbloqueia 42k, sub 4h, sub 3h e primeira prova", () => {
    const b = computeBadges([r(42.195, "02:59:10")], { founderNumber: null });
    expect(b.filter((x) => x.unlocked).map((x) => x.id).sort()).toEqual(["d42", "first", "sub3-42", "sub4-42"].sort());
  });
  it("DNF não conta", () => {
    expect(computeBadges([r(10, "00:45:00", "2025-01-01", false)], { founderNumber: null }).some((x) => x.unlocked)).toBe(false);
  });
  it("21K comercial dentro da tolerância conta como meia; 21K muito diferente não", () => {
    expect(computeBadges([r(21.0975, "01:55:00")], { founderNumber: null }).find((x) => x.id === "sub2-21")!.unlocked).toBe(true);
    expect(computeBadges([r(19, "01:20:00")], { founderNumber: null }).find((x) => x.id === "d21")!.unlocked).toBe(false);
  });
  it("melhor marca escolhe o menor tempo e calcula pace", () => {
    const m = bestMarks([r(10, "00:52:00", "2025-03-01"), r(10, "00:48:30", "2025-06-01")]).find((x) => x.key === "10K")!;
    expect(m.timeMs).toBe(2_910_000);
    expect(m.paceSecPerKm).toBe(291);
  });
});
