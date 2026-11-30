"use server";
import { parseRaceTime } from "@trb/shared";
import { compareTime, distanceBySlug } from "./data";
import { rateLimit } from "@/lib/server/rate-limit";
import { headers } from "next/headers";

export async function compareAction(input: { d: string; s: string; age: string; h: string; m: string; sec: string }) {
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  if (!(await rateLimit("compare", ip, 60, 600))) return { ok: false as const, error: "Muitas consultas. Aguarde um pouco." };
  const t = parseRaceTime(`${Number(input.h) || 0}:${String(Number(input.m) || 0).padStart(2, "0")}:${String(Number(input.sec) || 0).padStart(2, "0")}`);
  if (!t) return { ok: false as const, error: "Informe um tempo válido." };
  const sex = input.s === "F" ? "F" : "M";
  return { ok: true as const, timeMs: t.ms, ...(await compareTime(distanceBySlug(input.d), sex, input.age || null, t.ms)) };
}
