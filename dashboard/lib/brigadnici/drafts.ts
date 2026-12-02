// Nový recept z kuchyně (Jarin 2. 12. 2026): vedení zadá brigádníkovi úkol
// „📝 Nový recept: <název>“. Brigádník při vaření zapisuje suroviny s množstvím,
// kroky postupu a poznámky k úpravě (zapsané už nemění), na konci celkovou váhu
// a počet porcí. Vedení vidí celý záznam, opraví ho a příště vznikne další verze.
import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperTasks, recipeDraftLines, recipeDrafts } from "@/lib/db/schema";
import { getHelperByToken } from "./server";

export type DraftLine = { id: string; kind: "ingredient" | "step" | "note"; name: string | null; amount: number | null; unit: string | null; text: string | null; authorName: string | null; createdAt: Date; editedByName: string | null; editedAt: Date | null };
export type Draft = { id: string; name: string; helperTaskId: string | null; madeBy: string | null; createdByName: string | null; startedAt: Date; finishedAt: Date | null; totalWeightG: number | null; portions: number | null; resultNote: string | null; lines: DraftLine[] };

export const UNITS = ["g", "ml", "ks", "kg", "l", "lžíce", "lžička", "špetka"] as const;
const UUID = /^[0-9a-f-]{36}$/i;

export async function draftsTablesExist(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.recipe_draft_lines') IS NOT NULL AS present`);
  return (r.rows?.[0] as { present?: boolean } | undefined)?.present === true;
}

function toLine(r: typeof recipeDraftLines.$inferSelect): DraftLine {
  return { ...r, kind: r.kind as DraftLine["kind"], amount: r.amount === null ? null : Number(r.amount) };
}

async function withLines(rows: (typeof recipeDrafts.$inferSelect)[]): Promise<Draft[]> {
  if (rows.length === 0) return [];
  const lines = await db.select().from(recipeDraftLines).where(inArray(recipeDraftLines.draftId, rows.map((r) => r.id))).orderBy(asc(recipeDraftLines.createdAt));
  return rows.map((r) => ({ ...r, lines: lines.filter((l) => l.draftId === r.id).map(toLine) }));
}

export async function getDraft(id: string): Promise<Draft | null> {
  if (!UUID.test(id)) return null;
  const rows = await db.select().from(recipeDrafts).where(eq(recipeDrafts.id, id)).limit(1);
  return (await withLines(rows))[0] ?? null;
}

/** Návrhy k úkolům (karta brigádníka i správa). Klíč = id úkolu. */
export async function draftsForTasks(taskIds: string[]): Promise<Map<string, Draft>> {
  const ids = taskIds.filter((t) => UUID.test(t));
  if (ids.length === 0 || !(await draftsTablesExist())) return new Map();
  const rows = await db.select().from(recipeDrafts).where(inArray(recipeDrafts.helperTaskId, ids));
  return new Map((await withLines(rows)).map((d) => [d.helperTaskId!, d]));
}

/** Všechny verze téhož receptu (podle názvu), nejnovější první. */
export async function draftVersions(name: string) {
  return db
    .select({ id: recipeDrafts.id, startedAt: recipeDrafts.startedAt, finishedAt: recipeDrafts.finishedAt, madeBy: recipeDrafts.madeBy, portions: recipeDrafts.portions })
    .from(recipeDrafts)
    .where(sql`lower(${recipeDrafts.name}) = lower(${name})`)
    .orderBy(desc(recipeDrafts.startedAt));
}

export async function listDrafts() {
  return db.select().from(recipeDrafts).orderBy(desc(recipeDrafts.startedAt)).limit(200);
}

export async function addDraftTask(input: { helperId: string; helperName: string; day: string; name: string; byName: string | null }) {
  const [{ max }] = (await db.execute(sql`SELECT coalesce(max(sort), 0) AS max FROM helper_tasks WHERE helper_id = ${input.helperId} AND day = ${input.day}`)).rows as { max: number }[];
  const [task] = await db
    .insert(helperTasks)
    .values({ helperId: input.helperId, day: input.day, title: `📝 Nový recept: ${input.name}`, photoRequired: false, sort: Number(max) + 1 })
    .returning({ id: helperTasks.id });
  await db.insert(recipeDrafts).values({ name: input.name, helperTaskId: task.id, helperId: input.helperId, madeBy: input.helperName, createdByName: input.byName });
}

/** Brigádník smí zapisovat jen do návrhu svého nehotového úkolu (oprávnění = osobní odkaz). */
async function draftOfHelper(token: string, draftId: string) {
  const helper = await getHelperByToken(token);
  if (!helper || !UUID.test(draftId)) return null;
  const [row] = await db
    .select({ id: recipeDrafts.id, finishedAt: recipeDrafts.finishedAt, taskId: recipeDrafts.helperTaskId, doneAt: helperTasks.doneAt })
    .from(recipeDrafts)
    .innerJoin(helperTasks, eq(helperTasks.id, recipeDrafts.helperTaskId))
    .where(and(eq(recipeDrafts.id, draftId), eq(helperTasks.helperId, helper.id)))
    .limit(1);
  if (!row || row.finishedAt || row.doneAt) return null;
  return { ...row, helperName: helper.name };
}

export type LineInput = { kind: "ingredient" | "step" | "note"; name?: string; amount?: number | null; unit?: string; text?: string };

export function cleanLine(input: LineInput): LineInput | null {
  const name = (input.name ?? "").trim().slice(0, 120);
  const text = (input.text ?? "").trim().slice(0, 1000);
  if (input.kind === "ingredient") {
    const amount = input.amount != null && Number.isFinite(input.amount) && input.amount > 0 && input.amount < 1_000_000 ? Math.round(input.amount * 100) / 100 : null;
    const unit = (UNITS as readonly string[]).includes(input.unit ?? "") ? input.unit! : "g";
    if (!name || amount === null) return null;
    return { kind: "ingredient", name, amount, unit, text: text || undefined };
  }
  if (!text) return null;
  return { kind: input.kind, text };
}

export async function addLineByHelper(token: string, draftId: string, input: LineInput): Promise<boolean> {
  const found = await draftOfHelper(token, draftId);
  const line = cleanLine(input);
  if (!found || !line) return false;
  await db.insert(recipeDraftLines).values({ draftId, kind: line.kind, name: line.name ?? null, amount: line.amount != null ? String(line.amount) : null, unit: line.unit ?? null, text: line.text ?? null, authorName: found.helperName });
  return true;
}

/** Výsledek + úkol hotový. */
export async function finishByHelper(token: string, draftId: string, totalWeightG: number | null, portions: number | null, note: string | null): Promise<boolean> {
  const found = await draftOfHelper(token, draftId);
  if (!found || !portions) return false;
  const now = new Date();
  await db.update(recipeDrafts).set({ finishedAt: now, totalWeightG, portions, resultNote: note }).where(eq(recipeDrafts.id, draftId));
  if (found.taskId) await db.update(helperTasks).set({ doneAt: now }).where(and(eq(helperTasks.id, found.taskId), isNull(helperTasks.doneAt)));
  return true;
}

// ---- Vedení ----

export async function addLineByManager(draftId: string, input: LineInput, byName: string) {
  const line = cleanLine(input);
  if (!line || !UUID.test(draftId)) return;
  await db.insert(recipeDraftLines).values({ draftId, kind: line.kind, name: line.name ?? null, amount: line.amount != null ? String(line.amount) : null, unit: line.unit ?? null, text: line.text ?? null, authorName: byName });
}

export async function editLineByManager(lineId: string, input: LineInput, byName: string) {
  const line = cleanLine(input);
  if (!line || !UUID.test(lineId)) return;
  await db
    .update(recipeDraftLines)
    .set({ name: line.name ?? null, amount: line.amount != null ? String(line.amount) : null, unit: line.unit ?? null, text: line.text ?? null, editedByName: byName, editedAt: new Date() })
    .where(eq(recipeDraftLines.id, lineId));
}

export async function deleteLineByManager(lineId: string) {
  if (UUID.test(lineId)) await db.delete(recipeDraftLines).where(eq(recipeDraftLines.id, lineId));
}

export async function setResultByManager(draftId: string, totalWeightG: number | null, portions: number | null, note: string | null, name: string | null) {
  if (!UUID.test(draftId)) return;
  await db.update(recipeDrafts).set({ totalWeightG, portions, resultNote: note, ...(name ? { name } : {}) }).where(eq(recipeDrafts.id, draftId));
}
