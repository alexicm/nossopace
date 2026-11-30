import "server-only";
import type { Db } from "@trb/database";
import { db } from "@/lib/server/db";
import type { Staff } from "./access";

/** Registro de atividades: toda ação do painel passa por aqui (quem, o quê, em qual registro, antes/depois). */
export async function audit(
  staff: Pick<Staff, "actor">,
  action: string,
  entity: { type: string; id?: string | null },
  change?: { before?: unknown; after?: unknown },
  tx?: Db,
) {
  const d = tx ?? (await db());
  await d.query(
    `insert into audit_logs (actor_type, actor_id, action, entity_type, entity_id, before, after) values ('user',$1,$2,$3,$4,$5,$6)`,
    [staff.actor, action, entity.type, entity.id ?? null, change?.before === undefined ? null : JSON.stringify(change.before), change?.after === undefined ? null : JSON.stringify(change.after)],
  );
}
