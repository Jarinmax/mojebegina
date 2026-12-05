// Brigádníci — datová vrstva (Jarin 30. 11. 2026). Vedení (Lucie, Jarin)
// zakládá karty a úkoly; brigádník pracuje jen přes svůj osobní odkaz
// (token) a vidí výhradně svoji kartu.
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperDays, helperDaySupervisors, helperPayouts, helperTasks, helperTemplates, helpers } from "@/lib/db/schema";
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

export async function updateHelper(id: string, patch: { name?: string; dailyRateKc?: number; payPerBeginaKc?: number | null; payPerSacekKc?: number | null; active?: boolean }) {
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
  await db.update(helperTasks).set({ doneAt: null, reviewedAt: null, reviewedByName: null }).where(eq(helperTasks.id, taskId));
}

/** Vedení upraví text úkolu a povinnou fotku (Jarin 1. 12. 2026 — dřív šlo jen smazat). */
export async function updateTask(taskId: string, title: string, photo: boolean) {
  await db.update(helperTasks).set({ title, photoRequired: photo }).where(eq(helperTasks.id, taskId));
  await syncRunCountFromTitle(taskId, title);
}

/** Vedení změní počet begin u nehotového úkolu Výroba (Jarin 2. 12.: přímo číslem). */
export async function setProductionCount(taskId: string, count: number) {
  const [task] = await db.select({ title: helperTasks.title }).from(helperTasks).where(eq(helperTasks.id, taskId)).limit(1);
  if (!task) return;
  const label = count === 1 ? "1 begina" : count >= 2 && count <= 4 ? `${count} beginy` : `${count} begin`;
  const title = /\d{1,3}\s*begin(?:a|y|u)?\b/i.test(task.title)
    ? task.title.replace(/\d{1,3}\s*begin(?:a|y|u)?\b/i, label)
    : `${task.title} – ${label}`;
  await db.update(helperTasks).set({ title }).where(eq(helperTasks.id, taskId));
  await syncRunCountFromTitle(taskId, title);
}

/** „🍲 Výroba: Kulajda – 7 begin“ → 7. Bez čísla s „begin/beginy/beginu“ null. */
export function countFromTitle(title: string): number | null {
  const m = title.match(/(\d{1,3})\s*begin(?:a|y|u)?\b/i);
  const n = m ? Number(m[1]) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 200 ? n : null;
}

// Jarin 2. 12. 2026: „když to opravím, ať se to opraví i v jeho kartě.“ Úprava textu
// úkolu Výroba přepíše i počet begin ve várce (karta brigádníka bere počet a množství
// surovin z várky). Nehotový úkol = várka musí být otevřená, aby ji šlo odškrtávat.
async function syncRunCountFromTitle(taskId: string, title: string) {
  const [task] = await db
    .select({ runId: helperTasks.productionRunId, doneAt: helperTasks.doneAt })
    .from(helperTasks)
    .where(eq(helperTasks.id, taskId))
    .limit(1);
  if (!task?.runId || task.doneAt) return;
  const count = countFromTitle(title);
  if (count === null) return;
  await db.execute(sql`
    UPDATE production_runs
       SET batch_count = ${count}, cancelled_at = NULL, updated_at = now()
     WHERE id = ${task.runId} AND finished_at IS NULL`);
}

// ---- Kontrola úkolů (0075) — kontrolní osoba potvrzuje odškrtnuté úkoly ----

export async function reviewTablesExist(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.helper_day_supervisors') IS NOT NULL AS present`);
  return (r.rows?.[0] as { present?: boolean } | undefined)?.present === true;
}

/** Kdo kontroluje brigádníka v daný den: záznam na den, jinak výchozí kontrolní osoba. */
export async function supervisorFor(helperId: string, day: string): Promise<string | null> {
  const [override] = await db
    .select({ s: helperDaySupervisors.supervisorUserId })
    .from(helperDaySupervisors)
    .where(and(eq(helperDaySupervisors.helperId, helperId), eq(helperDaySupervisors.day, day)))
    .limit(1);
  if (override) return override.s;
  const [h] = await db.select({ s: helpers.supervisorUserId }).from(helpers).where(eq(helpers.id, helperId)).limit(1);
  return h?.s ?? null;
}

/** Záznam na den: undefined = žádný (platí výchozí), null = ten den nikdo, jinak id uživatele. */
export async function daySupervisorOverride(helperId: string, day: string): Promise<string | null | undefined> {
  const [row] = await db
    .select({ s: helperDaySupervisors.supervisorUserId })
    .from(helperDaySupervisors)
    .where(and(eq(helperDaySupervisors.helperId, helperId), eq(helperDaySupervisors.day, day)))
    .limit(1);
  return row ? row.s : undefined;
}

export async function setDefaultSupervisor(helperId: string, userId: string | null) {
  await db.update(helpers).set({ supervisorUserId: userId }).where(eq(helpers.id, helperId));
}

/** Kontrolní osoba jen na jeden den (null = ten den nikdo). */
export async function setDaySupervisor(helperId: string, day: string, userId: string | null) {
  await db
    .insert(helperDaySupervisors)
    .values({ helperId, day, supervisorUserId: userId })
    .onConflictDoUpdate({ target: [helperDaySupervisors.helperId, helperDaySupervisors.day], set: { supervisorUserId: userId } });
}

export async function clearDaySupervisor(helperId: string, day: string) {
  await db.delete(helperDaySupervisors).where(and(eq(helperDaySupervisors.helperId, helperId), eq(helperDaySupervisors.day, day)));
}

/** Brigádníci, které má daný uživatel v daný den zkontrolovat (allHelpers = vedení vidí všechny aktivní). */
export async function helpersToReview(userId: string, day: string, allHelpers: boolean): Promise<Helper[]> {
  const list = (await listHelpers()).filter((h) => h.active);
  if (allHelpers) return list;
  const out: Helper[] = [];
  for (const h of list) if ((await supervisorFor(h.id, day)) === userId) out.push(h);
  return out;
}

/** Počet odškrtnutých a ještě nezkontrolovaných úkolů pro kontrolní osobu (upozornění v kartě). */
export async function pendingReviewCount(userId: string, day: string): Promise<number> {
  let n = 0;
  for (const h of await helpersToReview(userId, day, false)) {
    n += (await tasksFor(h.id, day)).filter((t) => t.doneAt && !t.reviewedAt).length;
  }
  return n;
}

/** Kontrolní osoba potvrdí úkol. Smí jen u brigádníka, kterého má ten den svěřeného (vedení u všech). */
export async function reviewTask(taskId: string, user: { id: string; name: string | null; manager: boolean }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return { ok: false, error: "Úkol nebyl nalezen." };
  const [task] = await db.select().from(helperTasks).where(eq(helperTasks.id, taskId)).limit(1);
  if (!task) return { ok: false, error: "Úkol nebyl nalezen." };
  if (!task.doneAt) return { ok: false, error: "Úkol ještě není odškrtnutý." };
  if (!user.manager && (await supervisorFor(task.helperId, task.day)) !== user.id) return { ok: false, error: "Tohoto brigádníka dnes nekontroluješ." };
  await db.update(helperTasks).set({ reviewedAt: new Date(), reviewedByName: user.name ?? "kontrola" }).where(eq(helperTasks.id, taskId));
  return { ok: true };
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
  // Úkol „Nový recept“ se dokončuje zapsáním výsledku v kartě receptu (počet porcí).
  if (found.task.title.startsWith("📝 Nový recept:")) return false;
  // Úkol „Menu na týden“ se dokončuje odevzdáním menu (Jarin 2. 12. 2026).
  if (found.task.title.startsWith("🍽 Menu na týden")) return false;
  await db
    .update(helperTasks)
    .set(found.task.doneAt ? { doneAt: null, reviewedAt: null, reviewedByName: null } : { doneAt: new Date() })
    .where(eq(helperTasks.id, taskId));
  if (!found.task.doneAt) {
    await (await import("./notify")).notifySupervisorTaskDone(found.task, found.helper.name);
    await (await import("./production")).onProductionTaskDone(found.task, found.helper.name);
  }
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
  if (!found.task.doneAt) {
    await (await import("./notify")).notifySupervisorTaskDone(found.task, found.helper.name);
    await (await import("./production")).onProductionTaskDone(found.task, found.helper.name);
  }
  return { ok: true };
}

export async function photoKeyFor(taskId: string, access: { token?: string; manager?: boolean; userId?: string }): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return null;
  if (access.manager || access.userId) {
    const [task] = await db.select({ key: helperTasks.photoKey, helperId: helperTasks.helperId, day: helperTasks.day }).from(helperTasks).where(eq(helperTasks.id, taskId)).limit(1);
    if (!task) return null;
    if (access.manager) return task.key ?? null;
    if ((await reviewTablesExist()) && (await supervisorFor(task.helperId, task.day)) === access.userId) return task.key ?? null;
    if (!access.token) return null;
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

/** Počty úkolů po dnech (pro sérii dní v kartě brigádníka). */
export async function dayCounts(helperId: string, upTo: string): Promise<{ day: string; total: number; done: number }[]> {
  const r = await db.execute(sql`
    SELECT day::text AS day, count(*)::int AS total, count(done_at)::int AS done
    FROM helper_tasks WHERE helper_id = ${helperId} AND day <= ${upTo}
    GROUP BY day ORDER BY day DESC LIMIT 120`);
  return r.rows as { day: string; total: number; done: number }[];
}
