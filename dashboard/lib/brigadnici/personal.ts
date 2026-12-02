// Osobní složka brigádníka (Jarin 2. 12. 2026): vlastní úkoly ze soukromého
// života. Přístup jen přes osobní odkaz (token) — vedení je nikde nečte.
import { and, desc, eq, gte, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperPersonalTasks } from "@/lib/db/schema";
import { getHelperByToken } from "./server";

export type PersonalTask = typeof helperPersonalTasks.$inferSelect;
const ID_RE = /^[0-9a-f-]{36}$/i;

export async function personalTableExists(): Promise<boolean> {
  const r = await db.execute(sql`select to_regclass('public.helper_personal_tasks') as t`);
  return !!(r.rows?.[0] as { t: string | null } | undefined)?.t;
}

/** Otevřené úkoly + hotové za posledních 7 dní. */
export async function personalTasksFor(helperId: string): Promise<PersonalTask[]> {
  const since = new Date(Date.now() - 7 * 864e5);
  return db
    .select()
    .from(helperPersonalTasks)
    .where(and(eq(helperPersonalTasks.helperId, helperId), or(isNull(helperPersonalTasks.doneAt), gte(helperPersonalTasks.doneAt, since))))
    .orderBy(desc(helperPersonalTasks.createdAt))
    .limit(200);
}

export async function addPersonalTask(token: string, title: string): Promise<boolean> {
  const helper = await getHelperByToken(token);
  const t = title.trim().slice(0, 500);
  if (!helper || !t) return false;
  await db.insert(helperPersonalTasks).values({ helperId: helper.id, title: t });
  return true;
}

async function own(token: string, id: string) {
  const helper = await getHelperByToken(token);
  if (!helper || !ID_RE.test(id)) return null;
  const [row] = await db.select().from(helperPersonalTasks).where(and(eq(helperPersonalTasks.id, id), eq(helperPersonalTasks.helperId, helper.id))).limit(1);
  return row ?? null;
}

export async function togglePersonalTask(token: string, id: string): Promise<boolean> {
  const row = await own(token, id);
  if (!row) return false;
  await db.update(helperPersonalTasks).set({ doneAt: row.doneAt ? null : new Date() }).where(eq(helperPersonalTasks.id, id));
  return true;
}

/** Svůj osobní úkol si brigádník smí smazat (jen svůj, jen v osobní složce). */
export async function deletePersonalTask(token: string, id: string): Promise<boolean> {
  const row = await own(token, id);
  if (!row) return false;
  await db.delete(helperPersonalTasks).where(eq(helperPersonalTasks.id, id));
  return true;
}
