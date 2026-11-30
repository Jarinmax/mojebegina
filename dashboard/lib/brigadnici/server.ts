// Brigádníci — datová vrstva (Jarin 30. 11. 2026). Vedení (Lucie, Jarin)
// zakládá karty a úkoly; brigádník pracuje jen přes svůj osobní odkaz
// (token) a vidí výhradně svoji kartu.
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperDays, helperPayouts, helperTasks, helperTemplates, helpers } from "@/lib/db/schema";
import { sanitizeJpeg } from "@/lib/prace/jpeg";
import { getPhotoStorage } from "@/lib/prace/photoStorage";
import { TOKEN_RE } from "./money";

export type Helper = typeof helpers.$inferSelect;
export type HelperTask = typeof helperTasks.$inferSelect;

const newToken = () => randomBytes(24).toString("base64url");

export async function helpersTablesExist(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.helpers') IS NOT NULL AS present`);
  return (r.rows?.[0] as { present?: boolean } | undefined)?.present === true;
}

export async function listHelpers(): Promise<Helper[]> {
  return db.select().from(helpers).orderBy(desc(helpers.active), asc(helpers.name));
}

export async function getHelper(id: string): Promise<Helper | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select().from(helpers).where(eq(helpers.id, id)).limit(1);
  return row ?? null;
}

export async function getHelperByToken(token: string): Promise<Helper | null> {
  if (!TOKEN_RE.test(token)) return null;
  const [row] = await db.select().from(helpers).where(and(eq(helpers.token, token), eq(helpers.active, true))).limit(1);
  return row ?? null;
}

export async function createHelper(name: string, dailyRateKc: number): Promise<string> {
  const [row] = await db.insert(helpers).values({ name, dailyRateKc, token: newToken() }).returning({ id: helpers.id });
  return row.id;
}

export async function updateHelper(id: string, patch: { name?: string; dailyRateKc?: number; active?: boolean }) {
  await db.update(helpers).set(patch).where(eq(helpers.id, id));
}

/** Nový odkaz — starý okamžitě přestane fungovat. */
export async function regenerateToken(id: string) {
  await db.update(helpers).set({ token: newToken() }).where(eq(helpers.id, id));
}

export async function tasksFor(helperId: string, day: string): Promise<HelperTask[]> {
  return db
    .select()
    .from(helperTasks)
    .where(and(eq(helperTasks.helperId, helperId), eq(helperTasks.day, day)))
    .orderBy(asc(helperTasks.sort), asc(helperTasks.createdAt));
}

export async function addTasks(helperId: string, day: string, tasks: { title: string; photo: boolean }[]) {
  if (tasks.length === 0) return;
  const [{ max }] = (await db.execute(sql`SELECT coalesce(max(sort), 0) AS max FROM helper_tasks WHERE helper_id = ${helperId} AND day = ${day}`)).rows as { max: number }[];
  await db.insert(helperTasks).values(tasks.map((t, i) => ({ helperId, day, title: t.title, photoRequired: t.photo, sort: Number(max) + i + 1 })));
}

/** Smazat jde jen úkol, který ještě není hotový. */
export async function deleteOpenTask(taskId: string) {
  await db.delete(helperTasks).where(and(eq(helperTasks.id, taskId), isNull(helperTasks.doneAt)));
}

export async function reopenTask(taskId: string) {
  await db.update(helperTasks).set({ doneAt: null }).where(eq(helperTasks.id, taskId));
}

async function taskOfHelper(token: string, taskId: string): Promise<{ helper: Helper; task: HelperTask } | null> {
  const helper = await getHelperByToken(token);
  if (!helper || !/^[0-9a-f-]{36}$/i.test(taskId)) return null;
  const [task] = await db.select().from(helperTasks).where(and(eq(helperTasks.id, taskId), eq(helperTasks.helperId, helper.id))).limit(1);
  return task ? { helper, task } : null;
}

/** Brigádník odškrtne / vrátí úkol bez fotky. */
export async function toggleTaskByHelper(token: string, taskId: string): Promise<boolean> {
  const found = await taskOfHelper(token, taskId);
  if (!found || found.task.photoRequired) return false;
  await db.update(helperTasks).set({ doneAt: found.task.doneAt ? null : new Date() }).where(eq(helperTasks.id, taskId));
  return true;
}

/** Úkol s fotkou: fotka se vyčistí (bez EXIF/GPS), uloží a úkol je hotový. */
export async function completeWithPhoto(token: string, taskId: string, bytes: Uint8Array): Promise<{ ok: true } | { ok: false; error: string }> {
  const found = await taskOfHelper(token, taskId);
  if (!found) return { ok: false, error: "Úkol nebyl nalezen." };
  const storage = getPhotoStorage();
  if (!storage) return { ok: false, error: "Úložiště fotek není nastavené." };
  const clean = sanitizeJpeg(bytes);
  if (!clean.ok) return { ok: false, error: clean.error };
  const key = `brigadnici/${found.helper.id}/${taskId}-${randomBytes(6).toString("hex")}.jpg`;
  await storage.put(key, clean.value.bytes);
  await db.update(helperTasks).set({ photoKey: key, doneAt: new Date() }).where(eq(helperTasks.id, taskId));
  return { ok: true };
}

export async function photoKeyFor(taskId: string, access: { token?: string; manager?: boolean }): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return null;
  if (access.manager) {
    const [task] = await db.select({ key: helperTasks.photoKey }).from(helperTasks).where(eq(helperTasks.id, taskId)).limit(1);
    return task?.key ?? null;
  }
  if (!access.token) return null;
  const found = await taskOfHelper(access.token, taskId);
  return found?.task.photoKey ?? null;
}

export async function listDays(helperId: string) {
  return db.select().from(helperDays).where(eq(helperDays.helperId, helperId)).orderBy(desc(helperDays.day));
}

export async function setDay(helperId: string, day: string, amountKc: number, note: string | null) {
  await db
    .insert(helperDays)
    .values({ helperId, day, amountKc, note })
    .onConflictDoUpdate({ target: [helperDays.helperId, helperDays.day], set: { amountKc, note } });
}

export async function clearDay(helperId: string, day: string) {
  await db.delete(helperDays).where(and(eq(helperDays.helperId, helperId), eq(helperDays.day, day)));
}

export async function listPayouts(helperId: string) {
  return db.select().from(helperPayouts).where(eq(helperPayouts.helperId, helperId)).orderBy(desc(helperPayouts.paidOn), desc(helperPayouts.createdAt));
}

export async function addPayout(helperId: string, paidOn: string, amountKc: number, kind: "zaloha" | "vyplata", forMonth: string, note: string | null) {
  await db.insert(helperPayouts).values({ helperId, paidOn, amountKc, kind, forMonth, note });
}

export async function deletePayout(id: string) {
  await db.delete(helperPayouts).where(eq(helperPayouts.id, id));
}

export async function listTemplates() {
  return db.select().from(helperTemplates).orderBy(asc(helperTemplates.name));
}

export async function saveTemplate(name: string, tasks: { title: string; photo: boolean }[]) {
  await db.insert(helperTemplates).values({ name, tasks });
}

/** Přehled pro seznam: dnešní úkoly hotovo / celkem a kolik zbývá vyplatit. */
export async function helperOverview(day: string) {
  const r = await db.execute(sql`
    SELECT h.id,
           (SELECT count(*)::int FROM helper_tasks t WHERE t.helper_id = h.id AND t.day = ${day}) AS tasks,
           (SELECT count(*)::int FROM helper_tasks t WHERE t.helper_id = h.id AND t.day = ${day} AND t.done_at IS NOT NULL) AS done,
           coalesce((SELECT sum(amount_kc) FROM helper_days d WHERE d.helper_id = h.id), 0)::int
             - coalesce((SELECT sum(amount_kc) FROM helper_payouts p WHERE p.helper_id = h.id), 0)::int AS owed
    FROM helpers h`);
  return new Map((r.rows as { id: string; tasks: number; done: number; owed: number }[]).map((x) => [x.id, x]));
}
