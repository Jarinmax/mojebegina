"use server";

// Obnovení košíku z odkazu v e-mailu „Váš košík na begina.cz na vás počká“.
import { draftIdFromRestoreToken, type DraftLine } from "@/lib/eshop/abandonedCart";
import { loadDraftLines } from "@/lib/eshop/abandonedCartServer";
import { reviewSecret } from "@/lib/eshop/reviews";

export async function restoreCartAction(token: string): Promise<{ ok: true; lines: DraftLine[] } | { ok: false }> {
  const secret = reviewSecret();
  const id = secret ? draftIdFromRestoreToken(token, secret) : null;
  if (!id) return { ok: false };
  const lines = await loadDraftLines(id).catch(() => null);
  return lines && lines.length > 0 ? { ok: true, lines } : { ok: false };
}
