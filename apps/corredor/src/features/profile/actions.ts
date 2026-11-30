"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentProfile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { randomToken } from "@/lib/server/crypto";

const prefsSchema = z.object({ public_profile: z.boolean(), show_photo: z.boolean(), show_city: z.boolean(), indexable: z.boolean(), marketing_opt_in: z.boolean() });

export async function savePrivacyAction(input: unknown) {
  const p = await currentProfile();
  if (!p?.athlete_id) return { ok: false as const, error: "Sessão expirada" };
  const v = prefsSchema.parse(input);
  const indexable = v.public_profile && v.indexable;
  const d = await db();
  await d.query(`update privacy_preferences set public_profile=$2, show_photo=$3, show_city=$4, indexable=$5, marketing_opt_in=$6, updated_at=now() where athlete_id=$1`,
    [p.athlete_id, v.public_profile, v.show_photo, v.show_city, indexable, v.marketing_opt_in]);
  await d.query(`update athletes set indexable = $2 where id = $1`, [p.athlete_id, indexable]);
  await d.query(`insert into consent_records (profile_id, kind, version, granted) values ($1,'marketing','2026-11-29',$2)`, [p.id, v.marketing_opt_in]);
  revalidatePath("/minha-conta", "layout");
  return { ok: true as const };
}

/** Gera novo token de verificação: o QR antigo deixa de funcionar imediatamente. */
export async function rotateTokenAction() {
  const p = await currentProfile();
  if (!p?.athlete_id) return { ok: false as const };
  const d = await db();
  await d.query(`update athlete_identities set verification_token = $2, token_revoked_at = now() where athlete_id = $1`, [p.athlete_id, randomToken(24)]);
  await d.query(`insert into audit_logs (actor_type, actor_id, action, entity_type, entity_id) values ('user',$1,'identity.token_rotate','athlete_identity',$2)`, [p.id, p.athlete_id]);
  revalidatePath("/minha-conta", "layout");
  return { ok: true as const };
}

export async function requestDeletionAction() {
  const p = await currentProfile();
  if (!p) return { ok: false as const };
  const d = await db();
  await d.query(`update profiles set status = 'DELETION_REQUESTED' where id = $1`, [p.id]);
  await d.query(`insert into privacy_requests (request_type, subject_reference, description) values ('removal', $1, 'Pedido feito pela área pessoal')`, [`profile:${p.id}`]);
  return { ok: true as const };
}
