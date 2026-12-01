"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { reviewTask } from "@/lib/brigadnici/server";

// Kontrola úkolů brigádníků (Jarin 1. 12. 2026): kontrolní osoba smí JEN
// potvrdit „Zkontroloval jsem, úkol splněn“ — nic nemaže ani neupravuje.
export async function reviewTaskAction(f: FormData) {
  const ctx = await getAuthContext();
  if (!ctx) throw new Error("Nejsi přihlášený.");
  const r = await reviewTask(String(f.get("taskId") ?? ""), { id: ctx.userId, name: ctx.name, manager: isInvoiceIssuer(ctx) });
  if (!r.ok) throw new Error(r.error);
  revalidatePath("/rizeni-firmy/kontrola-brigadniku");
  revalidatePath("/rizeni-firmy");
  revalidatePath("/prace");
}
