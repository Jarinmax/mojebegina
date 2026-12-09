"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/data/authContext";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { canAssignHelperTasks, helperTaskDayAllowed } from "@/lib/brigadnici/assigners";
import { addTasks, getHelper } from "@/lib/brigadnici/server";

export type AssignState = { ok: boolean; message: string } | null;

/** Jarda zadá úkol do karty brigádníka (Lucie 8. 12. 2026). Jen přidání. */
export async function assignHelperTaskAction(_prev: AssignState, f: FormData): Promise<AssignState> {
  const ctx = await getAuthContext();
  if (!canAssignHelperTasks(ctx)) return { ok: false, message: "Nemáš oprávnění zadávat úkoly brigádníkům." };
  const helper = await getHelper(String(f.get("helperId") ?? ""));
  if (!helper || !helper.active) return { ok: false, message: "Vyber brigádníka." };
  const day = String(f.get("day") ?? "");
  if (!helperTaskDayAllowed(day, pragueToday(new Date()))) return { ok: false, message: "Datum musí být dnes až 30 dní dopředu." };
  const title = String(f.get("title") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 2000);
  if (!title) return { ok: false, message: "Napiš, co má udělat." };
  await addTasks(helper.id, day, [{ title, photo: f.get("photo") === "on" }]);
  revalidatePath("/prace");
  revalidatePath(`/rizeni-firmy/brigadnici/${helper.id}`);
  return { ok: true, message: `Zadáno: ${helper.name}, ${day.split("-").reverse().join(". ")}.` };
}
