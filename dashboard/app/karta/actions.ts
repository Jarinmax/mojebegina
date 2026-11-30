"use server";

import { revalidatePath } from "next/cache";
import { toggleTaskByHelper } from "@/lib/brigadnici/server";

/** Brigádník odškrtne úkol bez fotky — oprávnění = jeho osobní odkaz. */
export async function toggleTaskAction(f: FormData) {
  const token = String(f.get("token") ?? "");
  await toggleTaskByHelper(token, String(f.get("taskId") ?? ""));
  revalidatePath(`/karta/${token}`);
}
