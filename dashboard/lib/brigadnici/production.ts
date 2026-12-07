// Brigádníci — úkol „výroba podle receptu“ (Jarin 1. 12. 2026): vedení zadá
// recept a počet begin, vznikne rozpracovaná várka (stejná jako „Začít výrobu“
// v Receptech) a brigádník ji odškrtává přímo ve své kartě. Vedení i kontrolní
// osoba vidí postup.
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperTasks } from "@/lib/db/schema";
import { beginLabel } from "@/lib/receptury/recipes";
import { batchCountFor, batchLinesFor, litres, packLabel, packTotalMl, type PackLine } from "@/lib/receptury/runPackaging";
import { loadRecipes } from "@/lib/receptury/recipesServer";
import { closeRun, createRun, getRun, productionRunsTableExists, type ProductionRun } from "@/lib/receptury/productionRuns";
import { getHelperByToken } from "./server";

export async function recipeOptions(): Promise<{ slug: string; name: string; category: string }[]> {
  if (!(await productionRunsTableExists())) return [];
  const { recipes } = await loadRecipes();
  return recipes.filter((r) => !r.archived).map((r) => ({ slug: r.slug, name: r.name, category: r.category }));
}

/** Kategorie receptu (kvůli nabídce balení ve formuláři). */
export async function recipeCategory(slug: string): Promise<string | null> {
  const { recipes } = await loadRecipes();
  return recipes.find((r) => r.slug === slug)?.category ?? null;
}

/**
 * Lucie 7. 12. 2026: s balením (beginy + sáčky 500 ml + ochutnávky 108 ml)
 * se suroviny počítají přesně podle objemu; jinak počet begin jako dřív.
 */
export async function addProductionTask(input: { helperId: string; day: string; slug: string; count: number; packaging?: PackLine[]; photo: boolean; byUserId: string; byName: string | null; helperName: string }) {
  const { recipes } = await loadRecipes();
  const recipe = recipes.find((r) => r.slug === input.slug);
  if (!recipe) throw new Error("Recept nenalezen.");
  const packaging = input.packaging?.filter((l) => l.count > 0) ?? [];
  const onlyBeginy = packaging.length === 0 || (packaging.length === 1 && packaging[0].volumeMl === 3000);
  const totalMl = onlyBeginy ? null : packTotalMl(packaging);
  const count = onlyBeginy ? (packaging[0]?.count ?? input.count) : batchCountFor(totalMl!, recipe.batchMl);
  if (count < 1) throw new Error("Zadejte aspoň jedno balení.");
  const runId = await createRun({
    recipeSlug: recipe.slug,
    recipeName: recipe.name,
    category: recipe.category,
    packaging: onlyBeginy ? null : packaging,
    totalMl,
    batchCount: count,
    batchMl: recipe.batchMl,
    items: recipe.items.map((i) => ({ name: i.ingredient.name, quantity: i.quantity, unit: i.unit })),
    steps: recipe.procedureSteps ?? [],
    checks: recipe.procedureChecks ?? [],
    userId: input.byUserId,
    userName: `${input.helperName} (zadal ${input.byName ?? "vedoucí"})`,
  });
  const [{ max }] = (await db.execute(sql`SELECT coalesce(max(sort), 0) AS max FROM helper_tasks WHERE helper_id = ${input.helperId} AND day = ${input.day}`)).rows as { max: number }[];
  await db.insert(helperTasks).values({
    helperId: input.helperId,
    day: input.day,
    title: onlyBeginy
      ? `🍲 Výroba: ${recipe.name} – ${beginLabel(count)}`
      : `🍲 Výroba: ${recipe.name} – ${packLabel(packaging)}\nCelkem uvařit ${litres(totalMl!)}, pak naplnit: ${packLabel(packaging)}.`,
    photoRequired: input.photo,
    sort: Number(max) + 1,
    productionRunId: runId,
  });
}

/** Várky k úkolům (pro kartu, vedení i kontrolní osobu). */
export async function runsForTasks(tasks: { id: string; productionRunId: string | null }[]): Promise<Map<string, ProductionRun>> {
  const map = new Map<string, ProductionRun>();
  for (const t of tasks) {
    if (!t.productionRunId) continue;
    const run = await getRun(t.productionRunId).catch(() => null);
    if (run) map.set(t.id, run);
  }
  return map;
}

/** Brigádník smí odškrtávat jen várku svého úkolu (oprávnění = osobní odkaz). */
export async function runIdForHelperTask(token: string, taskId: string): Promise<string | null> {
  const helper = await getHelperByToken(token);
  if (!helper || !/^[0-9a-f-]{36}$/i.test(taskId)) return null;
  const [task] = await db
    .select({ runId: helperTasks.productionRunId })
    .from(helperTasks)
    .where(and(eq(helperTasks.id, taskId), eq(helperTasks.helperId, helper.id)))
    .limit(1);
  return task?.runId ?? null;
}

// Várka ↔ šarže (Jarin 1. 12. 2026): když brigádník odškrtne úkol „Výroba“,
// várka se dokončí a přiřadí k šarži. Šarže zapsaná předem (s číslem várky
// v poznámce) se použije; jinak se založí nová s výchozí trvanlivostí.
const RECIPE_TO_PRODUCT: Record<string, string> = {
  "gulasova-polevka-z-hlivy": "gulasova-polevka-z-hlivy-ustricne",
  "malinovy-svarak": "malinovy-svarak-nealko",
  "rajcatova-polevka-s-repou": "rajcatova-polevka-s-cervenou-repou",
  "saman-sirup": "bylinny-sirup-saman",
  "tomatova-polevka": "rajcatova-polevka",
  cosmopolitan: "kosmopolitan",
};

export type RunBatch = { code: string; bestBefore: string | null; lineId: string | null };

export async function batchForRun(runId: string): Promise<RunBatch | null> {
  if (!/^[0-9a-f-]{36}$/i.test(runId)) return null;
  const rows = (
    await db.execute(sql`
      SELECT b.code, l.id AS line_id, l.best_before
      FROM production_batches b
      LEFT JOIN production_batch_lines l ON l.batch_id = b.id
      WHERE (b.note ILIKE ${"%" + runId + "%"} OR b.source_ref = ${"varka:" + runId})
        AND b.cancelled_at IS NULL
      ORDER BY b.created_at DESC, l.volume_ml DESC
      LIMIT 1`)
  ).rows as { code: string; line_id: string | null; best_before: string | Date | null }[];
  const r = rows[0];
  if (!r) return null;
  const bb = r.best_before ? (r.best_before instanceof Date ? r.best_before.toISOString() : String(r.best_before)).slice(0, 10) : null;
  return { code: r.code, bestBefore: bb, lineId: r.line_id };
}

export async function batchesForRuns(runIds: string[]): Promise<Map<string, RunBatch>> {
  const map = new Map<string, RunBatch>();
  for (const id of runIds) {
    const b = await batchForRun(id).catch(() => null);
    if (b) map.set(id, b);
  }
  return map;
}

/** Úkol „Výroba“ odškrtnutý → dokončit várku a zajistit šarži. Chyby nesmí zablokovat odškrtnutí. */
export async function onProductionTaskDone(task: { productionRunId: string | null }, helperName: string): Promise<void> {
  const runId = task.productionRunId;
  if (!runId) return;
  try {
    const run = await getRun(runId);
    if (!run) return;
    await closeRun(runId, "finish");
    if (await batchForRun(runId)) return;
    const productSlug = RECIPE_TO_PRODUCT[run.recipeSlug] ?? run.recipeSlug;
    const [product] = (await db.execute(sql`SELECT id FROM products WHERE slug = ${productSlug} LIMIT 1`)).rows as { id: string }[];
    if (!product) return;
    const { createBatch } = await import("@/lib/vyroba/batchesServer");
    const { todayPrague } = await import("@/lib/projekt/projectServer");
    const volume = [3000, 650, 500, 200, 100].includes(run.batchMl) ? run.batchMl : 3000;
    // Lucie 7. 12. 2026: várka s balením → řádek šarže za každé balení.
    const packLines = run.packaging?.length ? batchLinesFor(run.packaging) : [];
    await createBatch(
      {
        productId: product.id,
        producedOn: todayPrague(),
        lines: packLines.length ? packLines : [{ volumeMl: volume as 3000, quantity: run.batchCount }],
        note: `Várka ${runId} – ${helperName}`,
      },
      { userId: null, name: `${helperName} (dovařeno v kartě)`, source: "web", sourceRef: `varka:${runId}` },
    );
  } catch (err) {
    console.error("onProductionTaskDone", err);
  }
}

// Jarin 3. 12. 2026: úkol „Výroba: Tomatová polévka – 8 begin“ zadaný přes asistenta
// neměl várku (jen text), takže Jirka neviděl suroviny a postup. Výrobní úkol bez
// várky se teď napojí na recept: automaticky při zadání přes asistenta, nebo
// tlačítkem „Připojit recept“ ve správě brigádníka.
const foldName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** „🍲 Výroba: Tomatová polévka – 8 begin“ → { name: "Tomatová polévka", count: 8 }. */
export function parseProductionTitle(title: string): { name: string; count: number } | null {
  const first = title.split("\n")[0];
  const m = first.match(/^\W*výroba\s*:\s*(.+?)\s*[–—-]\s*(\d{1,3})\s*begin(?:a|y|u)?\b/iu);
  if (!m) return null;
  const count = Number(m[2]);
  return count >= 1 && count <= 200 ? { name: m[1].trim(), count } : null;
}

/** Recept podle názvu z úkolu (bez ohledu na diakritiku a velikost písmen). */
export function matchRecipe<T extends { slug: string; name: string }>(recipes: T[], name: string): T | null {
  const n = foldName(name);
  return recipes.find((r) => foldName(r.name) === n) ?? null;
}

/** Napojí nehotový výrobní úkol bez várky na recept (slug, jinak podle názvu v úkolu). */
export async function attachRunToTask(input: { taskId: string; slug?: string | null; byUserId: string; byName: string | null }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await productionRunsTableExists())) return { ok: false, error: "Várky v databázi nejsou." };
  const [task] = await db
    .select({ id: helperTasks.id, title: helperTasks.title, runId: helperTasks.productionRunId, doneAt: helperTasks.doneAt, helperId: helperTasks.helperId })
    .from(helperTasks)
    .where(eq(helperTasks.id, input.taskId))
    .limit(1);
  if (!task) return { ok: false, error: "Úkol nenalezen." };
  if (task.runId) return { ok: false, error: "Úkol už recept má." };
  if (task.doneAt) return { ok: false, error: "Úkol je už hotový." };
  const parsed = parseProductionTitle(task.title);
  const { recipes } = await loadRecipes();
  const active = recipes.filter((r) => !r.archived);
  const recipe = input.slug ? active.find((r) => r.slug === input.slug) : parsed ? matchRecipe(active, parsed.name) : null;
  if (!recipe) return { ok: false, error: "Recept se nepodařilo najít – vyber ho ze seznamu." };
  const count = parsed?.count ?? 1;
  const helperName = (await db.execute(sql`SELECT name FROM helpers WHERE id = ${task.helperId}`)).rows[0] as { name?: string } | undefined;
  const runId = await createRun({
    recipeSlug: recipe.slug,
    recipeName: recipe.name,
    category: recipe.category,
    batchCount: count,
    batchMl: recipe.batchMl,
    items: recipe.items.map((i) => ({ name: i.ingredient.name, quantity: i.quantity, unit: i.unit })),
    steps: recipe.procedureSteps ?? [],
    checks: recipe.procedureChecks ?? [],
    userId: input.byUserId,
    userName: `${helperName?.name ?? "brigádník"} (zadal ${input.byName ?? "vedoucí"})`,
  });
  await db
    .update(helperTasks)
    .set({ productionRunId: runId, title: `🍲 Výroba: ${recipe.name} – ${beginLabel(count)}${task.title.includes("\n") ? task.title.slice(task.title.indexOf("\n")) : ""}` })
    .where(and(eq(helperTasks.id, task.id), sql`${helperTasks.productionRunId} IS NULL`));
  return { ok: true };
}
