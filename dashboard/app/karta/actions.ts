"use server";

import { revalidatePath } from "next/cache";
import { toggleTaskByHelper } from "@/lib/brigadnici/server";
import { runIdForHelperTask } from "@/lib/brigadnici/production";
import { getRunProgress, setRunMark, type RunProgress } from "@/lib/receptury/productionRuns";


/** Brigádník odškrtne úkol bez fotky — oprávnění = jeho osobní odkaz. */
export async function toggleTaskAction(f: FormData) {
  const token = String(f.get("token") ?? "");
  await toggleTaskByHelper(token, String(f.get("taskId") ?? ""));
  revalidatePath(`/karta/${token}`);
}

// Výroba podle receptu v kartě brigádníka — odškrtávání suroviny/kroku várky.

export async function helperRunMarkAction(token: string, taskId: string, runId: string, kind: "item" | "step", index: number, done: boolean): Promise<RunProgress | null> {
  const allowed = await runIdForHelperTask(token, taskId);
  if (!allowed || allowed !== runId) return null;
  return setRunMark(runId, kind, index, done);
}

export async function helperRunProgressAction(token: string, taskId: string, runId: string): Promise<RunProgress | null> {
  const allowed = await runIdForHelperTask(token, taskId);
  if (!allowed || allowed !== runId) return null;
  return getRunProgress(runId);
}
