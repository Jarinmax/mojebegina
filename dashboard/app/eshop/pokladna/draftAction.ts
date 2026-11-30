"use server";

// Opuštěný košík: rozpracovaná pokladna (e-mail + položky). Ukládá se jen
// e-mail, jméno a {sku, množství}; připomínku dostane jen stávající zákazník.
import { cleanDraftLines, normalizeDraftEmail } from "@/lib/eshop/abandonedCart";
import { saveCheckoutDraft } from "@/lib/eshop/abandonedCartServer";

export async function saveCheckoutDraftAction(rawEmail: string, rawName: string, rawLines: unknown): Promise<void> {
  const email = normalizeDraftEmail(rawEmail);
  if (!email) return;
  const name = typeof rawName === "string" && rawName.trim() ? rawName.trim().slice(0, 120) : null;
  try {
    await saveCheckoutDraft(email, name, cleanDraftLines(rawLines));
  } catch (error) {
    console.error("Pokladna: rozpracovaný košík se nepodařilo uložit", error);
  }
}
