// Brigádníci — úkol „výroba podle receptu“ (Jarin 1. 12. 2026): vedení zadá
// recept a počet begin, vznikne rozpracovaná várka (stejná jako „Začít výrobu“
// v Receptech) a brigádník ji odškrtává přímo ve své kartě. Vedení i kontrolní
// osoba vidí postup.
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperTasks } from "@/lib/db/schema";
import { beginLabel } from "@/lib/receptury/recipes";
import { loadRecipes } from "@/lib/receptury/recipesServer";
import { createRun, getRun, productionRunsTableExists, type ProductionRun } from "@/lib/receptury/productionRuns";
import { getHelperByToken } from "./server";

export async function recipeOptions(): Promise<{ slug: string; name: string }[]> {
  if (!(await productionRunsTableExists())) return [];
  const { recipes } = await loadRecipes();
  return recipes.filter((r) => !r.archived).map((r) => ({ slug: r.slug, name: r.name }));
}

export async function addProductionTask(input: { helperId: string; day: string; slug: string; count: number; photo: boolean; byUserId: string; byName: string | null; helperName: string }) {
  const { recipes } = await loadRecipes();
  const recipe = recipes.find((r) => r.slug === input.slug);
  if (!recipe) throw new Error("Recept nenalezen.");
  const runId = await createRun({
    recipeSlug: recipe.slug,
    recipeName: recipe.name,
    category: recipe.category,
    batchCount: input.count,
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
    title: `🍲 Výroba: ${recipe.name} – ${beginLabel(input.count)}`,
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
