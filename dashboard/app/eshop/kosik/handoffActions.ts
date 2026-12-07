"use server";

// Přechod z MojeBegina do e-shopu (lib/eshop/customerHandoff.ts): ověření
// podepsaného pasu na serveru, položky objednávky k zopakování a údaje
// karty pro pokladnu. Prohlížeč dostane jen to, co se týká jeho karty.
import { db } from "@/lib/db/client";
import { getCatalogIndex } from "@/lib/eshop/catalogServer";
import { loadReorderItems, reorderLines, type HandoffPrefill } from "@/lib/eshop/customerHandoff";
import { resolveHandoffToken } from "@/lib/eshop/handoffResolve";
import { isEshopPublic } from "@/lib/eshop/storeMode";

const EXPIRED = "Odkaz z MojeBegina už neplatí. Otevřete prosím „Objednat znovu“ v MojeBegina ještě jednou.";

export type HandoffAccepted =
  | { ok: true; organizationName: string; lines: { sku: string; quantity: number }[]; skipped: string[]; reorder: boolean; sellerName?: string | null }
  | { ok: false; error: string };

export async function acceptHandoffAction(token: string): Promise<HandoffAccepted> {
  if (!isEshopPublic()) return { ok: false, error: EXPIRED };
  const resolved = await resolveHandoffToken(db, token);
  if (!resolved) return { ok: false, error: EXPIRED };
  const { prefill } = resolved;
  const organizationName = prefill.company?.name ?? prefill.contact.name ?? "zákazníka";
  // Objednávka za zákazníka (Jarin 7. 12. 2026): prázdný košík, obchodník vybere zboží.
  if (resolved.kind === "seller") {
    return { ok: true, organizationName, lines: [], skipped: [], reorder: false, sellerName: prefill.seller?.name ?? null };
  }
  const payload = resolved.payload;
  if (!payload.r) return { ok: true, organizationName, lines: [], skipped: [], reorder: false };
  const items = await loadReorderItems(db, payload.o, payload.r);
  if (!items) return { ok: false, error: EXPIRED };
  const result = reorderLines(items, await getCatalogIndex());
  return { ok: true, organizationName, lines: result.lines, skipped: result.skipped, reorder: true };
}

export type HandoffPrefillResult = { ok: true; prefill: HandoffPrefill } | { ok: false; error: string };

export async function handoffPrefillAction(token: string): Promise<HandoffPrefillResult> {
  if (!isEshopPublic()) return { ok: false, error: EXPIRED };
  const resolved = await resolveHandoffToken(db, token);
  return resolved ? { ok: true, prefill: resolved.prefill } : { ok: false, error: EXPIRED };
}
