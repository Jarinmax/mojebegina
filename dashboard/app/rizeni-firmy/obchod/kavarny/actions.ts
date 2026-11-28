"use server";

import { revalidatePath } from "next/cache";
import { saveCafeStatus } from "@/lib/obchod/cafeOverviewServer";

export type CafeStatusState = { error: string } | { success: string } | null;

export async function saveCafeStatusAction(ico: string, _prev: CafeStatusState, formData: FormData): Promise<CafeStatusState> {
  const n = (k: string) => {
    const v = Number(formData.get(k));
    return Number.isInteger(v) && v > 0 ? v : null;
  };
  const r = await saveCafeStatus({
    ico,
    status: String(formData.get("status") ?? "auto"),
    seasonFrom: n("seasonFrom"),
    seasonTo: n("seasonTo"),
    note: String(formData.get("note") ?? ""),
  });
  if (!r.ok) return { error: r.error };
  revalidatePath("/rizeni-firmy/obchod/kavarny");
  revalidatePath(`/rizeni-firmy/obchod/kavarny/${ico}`);
  return { success: "Uloženo." };
}
