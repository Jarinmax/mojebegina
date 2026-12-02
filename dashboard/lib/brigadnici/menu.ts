// Týdenní menu bistra (Jarin 2. 12. 2026): vedení zadá kuchařce úkol
// „🍽 Menu na týden …“. Kuchařka ve své kartě vyfotí vymyšlené menu, appka
// z fotky udělá návrh po dnech (zdroj „z fotky“). Kuchařka smí jen přidávat
// (další fotky, další jídla) — upravit a smazat smí jen vedení.
import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperTasks, weeklyMenuItems, weeklyMenuPhotos, weeklyMenus } from "@/lib/db/schema";
import { sanitizeJpeg } from "@/lib/prace/jpeg";
import { getPhotoStorage } from "@/lib/prace/photoStorage";
import { getHelperByToken } from "./server";
import { dateForCode, isCourse, MENU_TITLE_PREFIX, weekDays, weekLabel } from "./menuShared";

export type MenuItem = { id: string; day: string | null; course: string; text: string; priceKc: number | null; source: string; authorName: string | null; createdAt: Date; editedByName: string | null; editedAt: Date | null };
export type MenuPhoto = { id: string; uploadedByName: string | null; createdAt: Date };
export type WeeklyMenu = typeof weeklyMenus.$inferSelect & { items: MenuItem[]; photos: MenuPhoto[] };

const UUID = /^[0-9a-f-]{36}$/i;
export const AI_AUTHOR = "Návrh z fotky";

export async function menuTablesExist(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.weekly_menu_items') IS NOT NULL AS present`);
  return (r.rows?.[0] as { present?: boolean } | undefined)?.present === true;
}

async function hydrate(rows: (typeof weeklyMenus.$inferSelect)[]): Promise<WeeklyMenu[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [items, photos] = await Promise.all([
    db.select().from(weeklyMenuItems).where(inArray(weeklyMenuItems.menuId, ids)).orderBy(asc(weeklyMenuItems.createdAt)),
    db.select().from(weeklyMenuPhotos).where(inArray(weeklyMenuPhotos.menuId, ids)).orderBy(asc(weeklyMenuPhotos.createdAt)),
  ]);
  return rows.map((r) => ({
    ...r,
    items: items.filter((i) => i.menuId === r.id).map((i) => ({ ...i, priceKc: i.priceKc === null ? null : Number(i.priceKc) })),
    photos: photos.filter((p) => p.menuId === r.id).map((p) => ({ id: p.id, uploadedByName: p.uploadedByName, createdAt: p.createdAt })),
  }));
}

export async function getMenu(id: string): Promise<WeeklyMenu | null> {
  if (!UUID.test(id)) return null;
  return (await hydrate(await db.select().from(weeklyMenus).where(eq(weeklyMenus.id, id)).limit(1)))[0] ?? null;
}

export async function listMenus() {
  return db.select().from(weeklyMenus).orderBy(desc(weeklyMenus.weekStart), desc(weeklyMenus.createdAt)).limit(100);
}

/** Menu k úkolům (karta kuchařky i správa). Klíč = id úkolu. */
export async function menusForTasks(taskIds: string[]): Promise<Map<string, WeeklyMenu>> {
  const ids = taskIds.filter((t) => UUID.test(t));
  if (ids.length === 0 || !(await menuTablesExist())) return new Map();
  const menus = await hydrate(await db.select().from(weeklyMenus).where(inArray(weeklyMenus.helperTaskId, ids)));
  return new Map(menus.map((m) => [m.helperTaskId!, m]));
}

export async function addMenuTask(input: { helperId: string; helperName: string; day: string; weekStart: string; byName: string | null }) {
  const [{ max }] = (await db.execute(sql`SELECT coalesce(max(sort), 0) AS max FROM helper_tasks WHERE helper_id = ${input.helperId} AND day = ${input.day}`)).rows as { max: number }[];
  const [task] = await db
    .insert(helperTasks)
    .values({ helperId: input.helperId, day: input.day, title: `${MENU_TITLE_PREFIX} ${weekLabel(input.weekStart)}\nVyfoť menu, které jsi vymyslela – appka z něj udělá návrh po dnech. Pak můžeš jídla doplnit.`, photoRequired: false, sort: Number(max) + 1 })
    .returning({ id: helperTasks.id });
  const [menu] = await db.insert(weeklyMenus).values({ weekStart: input.weekStart, helperTaskId: task.id, helperId: input.helperId, cookName: input.helperName, createdByName: input.byName }).returning({ id: weeklyMenus.id });
  return menu.id;
}

/** Kuchařka smí přidávat jen do menu svého úkolu, dokud ho vedení neschválilo. */
async function menuOfHelper(token: string, menuId: string) {
  const helper = await getHelperByToken(token);
  if (!helper || !UUID.test(menuId)) return null;
  const [row] = await db
    .select({ menu: weeklyMenus })
    .from(weeklyMenus)
    .innerJoin(helperTasks, eq(helperTasks.id, weeklyMenus.helperTaskId))
    .where(and(eq(weeklyMenus.id, menuId), eq(helperTasks.helperId, helper.id)))
    .limit(1);
  if (!row || row.menu.status === "schvaleno") return null;
  return { menu: row.menu, helperName: helper.name };
}

export type ItemInput = { day: string | null; course: string; text: string; priceKc?: number | null };
export function cleanItem(weekStart: string, input: ItemInput): ItemInput | null {
  const text = input.text.trim().replace(/\s+/g, " ").slice(0, 300);
  if (text.length < 2 || !isCourse(input.course)) return null;
  const days = weekDays(weekStart).map((d) => d.date);
  const day = input.day && days.includes(input.day) ? input.day : null;
  const p = input.priceKc;
  const priceKc = p != null && Number.isFinite(p) && p > 0 && p < 100_000 ? Math.round(p * 100) / 100 : null;
  return { day, course: input.course, text, priceKc };
}

export async function addItemByHelper(token: string, menuId: string, input: ItemInput): Promise<boolean> {
  const own = await menuOfHelper(token, menuId);
  if (!own) return false;
  const item = cleanItem(own.menu.weekStart, input);
  if (!item) return false;
  await db.insert(weeklyMenuItems).values({ menuId, day: item.day, course: item.course, text: item.text, priceKc: item.priceKc == null ? null : String(item.priceKc), source: "kucharka", authorName: own.helperName });
  return true;
}

export async function submitByHelper(token: string, menuId: string): Promise<boolean> {
  const own = await menuOfHelper(token, menuId);
  if (!own) return false;
  await db.update(weeklyMenus).set({ submittedAt: new Date() }).where(eq(weeklyMenus.id, menuId));
  if (own.menu.helperTaskId) await db.update(helperTasks).set({ doneAt: new Date() }).where(and(eq(helperTasks.id, own.menu.helperTaskId), sql`${helperTasks.doneAt} IS NULL`));
  return true;
}

/** Fotka menu od kuchařky: vyčistí se (bez EXIF/GPS), uloží a z textu na ní vznikne návrh. */
export async function addPhotoByHelper(token: string, menuId: string, bytes: Uint8Array): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
  const own = await menuOfHelper(token, menuId);
  if (!own) return { ok: false, error: "Menu nebylo nalezeno nebo už je schválené." };
  const storage = getPhotoStorage();
  if (!storage) return { ok: false, error: "Úložiště fotek není nastavené." };
  const clean = sanitizeJpeg(bytes);
  if (!clean.ok) return { ok: false, error: clean.error };
  const key = `menu/${menuId}/${randomBytes(8).toString("hex")}.jpg`;
  await storage.put(key, clean.value.bytes);
  await db.insert(weeklyMenuPhotos).values({ menuId, photoKey: key, uploadedByName: own.helperName });
  const added = await readPhotoIntoMenu(own.menu, clean.value.bytes);
  return { ok: true, added };
}

/** Přečte fotku a přidá jídla jako návrh. Chyba se zapíše k menu (fotka zůstává). */
export async function readPhotoIntoMenu(menu: typeof weeklyMenus.$inferSelect, jpeg: Uint8Array): Promise<number> {
  await db.update(weeklyMenus).set({ aiStatus: "cte", aiError: null }).where(eq(weeklyMenus.id, menu.id));
  try {
    const { extractMenuFromPhoto } = await import("./menuExtraction");
    const items = await extractMenuFromPhoto(jpeg, menu.id);
    const rows = items
      .map((i) => cleanItem(menu.weekStart, { day: i.day === "tyden" ? null : dateForCode(menu.weekStart, i.day), course: i.course, text: i.text, priceKc: i.priceKc }))
      .filter((x): x is ItemInput => x !== null)
      .map((i) => ({ menuId: menu.id, day: i.day, course: i.course, text: i.text, priceKc: i.priceKc == null ? null : String(i.priceKc), source: "foto", authorName: AI_AUTHOR }));
    if (rows.length) await db.insert(weeklyMenuItems).values(rows);
    await db.update(weeklyMenus).set({ aiStatus: rows.length ? "hotovo" : "prazdne" }).where(eq(weeklyMenus.id, menu.id));
    return rows.length;
  } catch (error) {
    console.error("Menu: čtení fotky selhalo", error);
    await db.update(weeklyMenus).set({ aiStatus: "chyba", aiError: error instanceof Error ? error.message.slice(0, 300) : "Neznámá chyba" }).where(eq(weeklyMenus.id, menu.id));
    return 0;
  }
}

/** Vedení: znovu přečíst poslední fotku. */
export async function rereadLastPhoto(menuId: string): Promise<number> {
  const menu = (await db.select().from(weeklyMenus).where(eq(weeklyMenus.id, menuId)).limit(1))[0];
  if (!menu) return 0;
  const [photo] = await db.select().from(weeklyMenuPhotos).where(eq(weeklyMenuPhotos.menuId, menuId)).orderBy(desc(weeklyMenuPhotos.createdAt)).limit(1);
  const storage = getPhotoStorage();
  if (!photo || !storage?.read) return 0;
  const stream = await storage.read(photo.photoKey);
  if (!stream) return 0;
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return readPhotoIntoMenu(menu, bytes);
}

/** Fotka menu: kuchařka svým odkazem (jen svoje menu) nebo vedení. */
export async function menuPhotoKey(photoId: string, access: { token?: string; manager?: boolean }): Promise<string | null> {
  if (!UUID.test(photoId)) return null;
  const [row] = await db
    .select({ key: weeklyMenuPhotos.photoKey, helperId: helperTasks.helperId })
    .from(weeklyMenuPhotos)
    .innerJoin(weeklyMenus, eq(weeklyMenus.id, weeklyMenuPhotos.menuId))
    .leftJoin(helperTasks, eq(helperTasks.id, weeklyMenus.helperTaskId))
    .where(eq(weeklyMenuPhotos.id, photoId))
    .limit(1);
  if (!row) return null;
  if (access.manager) return row.key;
  if (!access.token) return null;
  const helper = await getHelperByToken(access.token);
  return helper && helper.id === row.helperId ? row.key : null;
}

// ——— Vedení (Lucie, Jarin): úpravy, mazání, schválení ———
export async function addItemByManager(menuId: string, input: ItemInput, byName: string) {
  const menu = await getMenu(menuId);
  const item = menu && cleanItem(menu.weekStart, input);
  if (!menu || !item) return false;
  await db.insert(weeklyMenuItems).values({ menuId, day: item.day, course: item.course, text: item.text, priceKc: item.priceKc == null ? null : String(item.priceKc), source: "vedeni", authorName: byName });
  return true;
}
export async function editItemByManager(itemId: string, input: ItemInput, byName: string) {
  if (!UUID.test(itemId)) return false;
  const [row] = await db.select({ menuId: weeklyMenuItems.menuId, weekStart: weeklyMenus.weekStart }).from(weeklyMenuItems).innerJoin(weeklyMenus, eq(weeklyMenus.id, weeklyMenuItems.menuId)).where(eq(weeklyMenuItems.id, itemId)).limit(1);
  const item = row && cleanItem(row.weekStart, input);
  if (!item) return false;
  await db.update(weeklyMenuItems).set({ day: item.day, course: item.course, text: item.text, priceKc: item.priceKc == null ? null : String(item.priceKc), editedByName: byName, editedAt: new Date() }).where(eq(weeklyMenuItems.id, itemId));
  return true;
}
export async function deleteItemByManager(itemId: string) {
  if (!UUID.test(itemId)) return false;
  await db.delete(weeklyMenuItems).where(eq(weeklyMenuItems.id, itemId));
  return true;
}
export async function setApproved(menuId: string, approved: boolean, byName: string) {
  if (!UUID.test(menuId)) return false;
  await db.update(weeklyMenus).set(approved ? { status: "schvaleno", approvedAt: new Date(), approvedByName: byName } : { status: "navrh", approvedAt: null, approvedByName: null }).where(eq(weeklyMenus.id, menuId));
  return true;
}

/** Menu kuchařky na tento a příští týden — v kartě je vidí každý den, ne jen v den úkolu. */
export async function menusForHelperWeeks(helperId: string, weekStarts: string[]): Promise<WeeklyMenu[]> {
  if (!UUID.test(helperId) || !(await menuTablesExist())) return [];
  return hydrate(await db.select().from(weeklyMenus).where(and(eq(weeklyMenus.helperId, helperId), inArray(weeklyMenus.weekStart, weekStarts))).orderBy(asc(weeklyMenus.weekStart)));
}
