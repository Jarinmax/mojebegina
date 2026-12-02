"use server";

import { revalidatePath } from "next/cache";
import { toggleTaskByHelper } from "@/lib/brigadnici/server";
import { runIdForHelperTask } from "@/lib/brigadnici/production";
import { addLineByHelper, finishByHelper } from "@/lib/brigadnici/drafts";
import { addItemByHelper, submitByHelper } from "@/lib/brigadnici/menu";
import { addPersonalTask, deletePersonalTask, togglePersonalTask } from "@/lib/brigadnici/personal";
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

// Nový recept z kuchyně — brigádník zapisuje suroviny, postup a poznámky.

const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
};

export async function draftAddLineAction(token: string, draftId: string, f: FormData): Promise<boolean> {
  const kind = String(f.get("kind") ?? "");
  if (kind !== "ingredient" && kind !== "step" && kind !== "note") return false;
  const ok = await addLineByHelper(token, draftId, { kind, name: String(f.get("name") ?? ""), amount: num(f.get("amount")), unit: String(f.get("unit") ?? "g"), text: String(f.get("text") ?? "") });
  revalidatePath(`/karta/${token}`);
  return ok;
}

export async function draftFinishAction(token: string, draftId: string, f: FormData): Promise<boolean> {
  const w = num(f.get("weight"));
  const p = num(f.get("portions"));
  const ok = await finishByHelper(token, draftId, w && w > 0 ? Math.round(w) : null, p && p > 0 ? Math.round(p) : null, String(f.get("note") ?? "").trim().slice(0, 500) || null);
  revalidatePath(`/karta/${token}`);
  return ok;
}

// Osobní složka — vlastní úkoly brigádníka, vidí je jen on.

export async function personalAddAction(token: string, title: string): Promise<boolean> {
  const ok = await addPersonalTask(token, title);
  revalidatePath(`/karta/${token}`);
  return ok;
}
export async function personalToggleAction(token: string, id: string): Promise<boolean> {
  const ok = await togglePersonalTask(token, id);
  revalidatePath(`/karta/${token}`);
  return ok;
}
export async function personalDeleteAction(token: string, id: string): Promise<boolean> {
  const ok = await deletePersonalTask(token, id);
  revalidatePath(`/karta/${token}`);
  return ok;
}

// Týdenní menu — kuchařka smí jen přidávat jídla a menu odevzdat.
export async function menuAddItemAction(token: string, menuId: string, input: { day: string | null; course: string; text: string; priceKc: number | null }): Promise<boolean> {
  const ok = await addItemByHelper(token, menuId, input);
  revalidatePath(`/karta/${token}`);
  return ok;
}
export async function menuSubmitAction(token: string, menuId: string): Promise<boolean> {
  const ok = await submitByHelper(token, menuId);
  revalidatePath(`/karta/${token}`);
  return ok;
}
