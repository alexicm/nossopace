import "server-only";
import { cache } from "react";
import { db } from "@/lib/server/db";

/** Guia editorial de provas (curadoria, não resultado oficial). Lido da tabela race_guide_entries. */
export const GUIDE_CATEGORIES = [
  { key: "MARATHON", slug: "42k", label: "Maratonas", short: "42,195 km" },
  { key: "HALF_MARATHON", slug: "21k", label: "Meias-maratonas", short: "21,097 km" },
  { key: "10K", slug: "10k", label: "10 km", short: "10 km" },
  { key: "5K", slug: "5k", label: "5 km", short: "5 km" },
] as const;
export type GuideCategory = (typeof GUIDE_CATEGORIES)[number]["key"];

export interface GuideEntry {
  category: GuideCategory;
  position: number;
  label: string;
  city: string | null;
  state: string | null;
  rp: number | null;
  highlight: string | null;
  eventSlug: string | null;
  eventName: string | null;
}
export interface Guide {
  slug: string;
  title: string;
  year: number;
  criteria: string | null;
  calendarNote: string | null;
  sourceNote: string | null;
  entries: GuideEntry[];
  events: number;
}

export const loadGuide = cache(async (slug = "melhores-corridas-2026"): Promise<Guide | null> => {
  const d = await db();
  const [g] = await d.query<{ id: string; slug: string; title: string; year: number; criteria: string | null; calendar_note: string | null; source_note: string | null }>(
    `select id, slug, title, year, criteria, calendar_note, source_note from race_guides where slug = $1 and published`, [slug]);
  if (!g) return null;
  const rows = await d.query<{ category: GuideCategory; position: number; label: string; city: string | null; state: string | null; rp_rating: number | null; highlight: string | null; ev_slug: string | null; ev_name: string | null }>(
    `select e.category, e.position, e.label, e.city, e.state, e.rp_rating, e.highlight, ev.slug as ev_slug, ev.name as ev_name
       from race_guide_entries e left join race_events ev on ev.id = e.event_id
      where e.guide_id = $1 order by e.category, e.position`, [g.id]);
  const entries = rows.map((r) => ({ category: r.category, position: Number(r.position), label: r.label, city: r.city, state: r.state?.trim() ?? null, rp: r.rp_rating === null ? null : Number(r.rp_rating), highlight: r.highlight, eventSlug: r.ev_slug, eventName: r.ev_name }));
  return { slug: g.slug, title: g.title, year: Number(g.year), criteria: g.criteria, calendarNote: g.calendar_note, sourceNote: g.source_note, entries, events: new Set(entries.map((e) => e.eventSlug ?? e.label)).size };
});
