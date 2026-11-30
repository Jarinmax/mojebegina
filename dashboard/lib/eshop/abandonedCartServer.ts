import "server-only";

// Opuštěný košík — ukládání rozpracované pokladny a výběr připomínek (viz abandonedCart.ts).
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { loadPartnerOptOuts } from "./partnerMonthlyServer";
import { ABANDONED_CART_MAX_AGE_HOURS, ABANDONED_CART_REMIND_AFTER_HOURS, cleanDraftLines, type AbandonedCartItem, type DraftLine } from "./abandonedCart";

type Row = Record<string, unknown>;
const rowsOf = (result: { rows?: unknown[] }) => (result.rows ?? []) as Row[];

async function tableReady(): Promise<boolean> {
  try {
    const result = await db.execute(sql`SELECT to_regclass('public.abandoned_carts') IS NOT NULL AS present`);
    return rowsOf(result)[0]?.present === true;
  } catch {
    return false;
  }
}

/** Uloží (nebo přepíše) rozpracovaný košík pro e-mail. Prázdný košík ho smaže. */
export async function saveCheckoutDraft(email: string, name: string | null, lines: DraftLine[]): Promise<void> {
  if (!(await tableReady())) return;
  if (lines.length === 0) {
    await db.execute(sql`DELETE FROM abandoned_carts WHERE email = ${email} AND reminded_at IS NULL`);
    return;
  }
  await db.execute(sql`
    INSERT INTO abandoned_carts (email, name, lines) VALUES (${email}, ${name}, ${JSON.stringify(lines)}::jsonb)
    ON CONFLICT (email) WHERE reminded_at IS NULL
    DO UPDATE SET name = COALESCE(EXCLUDED.name, abandoned_carts.name), lines = EXCLUDED.lines, updated_at = now()
  `);
}

/** Po dokončené objednávce rozpracovaný košík zahodit. */
export async function clearCheckoutDraft(email: string): Promise<void> {
  if (!(await tableReady())) return;
  await db.execute(sql`DELETE FROM abandoned_carts WHERE email = ${email.trim().toLowerCase()} AND reminded_at IS NULL`);
}

export type DueAbandonedCart = { id: string; email: string; name: string | null; items: AbandonedCartItem[] };

/**
 * Košíky 24–72 h od poslední úpravy, dosud bez připomínky, jejichž e-mail
 * patří stávajícímu zákazníkovi (aspoň jedna zaplacená nestornovaná
 * objednávka dřív), mezitím neobjednal a neodhlásil se z obchodních sdělení.
 */
export async function dueAbandonedCarts(): Promise<DueAbandonedCart[]> {
  if (!(await tableReady())) return [];
  const result = await db.execute(sql`
    SELECT c.id, c.email, c.name, c.lines FROM abandoned_carts c
    WHERE c.reminded_at IS NULL
      AND c.updated_at <= now() - make_interval(hours => ${ABANDONED_CART_REMIND_AFTER_HOURS})
      AND c.updated_at >= now() - make_interval(hours => ${ABANDONED_CART_MAX_AGE_HOURS})
      AND EXISTS (SELECT 1 FROM orders o WHERE lower(trim(o.contact_email)) = c.email AND o.payment_status = 'paid'
                    AND o.fulfillment_status <> 'cancelled' AND o.ordered_at < c.created_at)
      AND NOT EXISTS (SELECT 1 FROM orders o WHERE lower(trim(o.contact_email)) = c.email AND o.ordered_at >= c.created_at - interval '1 hour')
      AND NOT EXISTS (SELECT 1 FROM email_optouts x WHERE x.email = c.email)
    ORDER BY c.updated_at
    LIMIT 50
  `);
  const refused = new Set(await loadPartnerOptOuts(db));
  const due: DueAbandonedCart[] = [];
  for (const row of rowsOf(result)) {
    const email = String(row.email);
    if (refused.has(email)) continue;
    const items = await describeLines(cleanDraftLines(row.lines));
    if (items.length === 0) continue;
    due.push({ id: String(row.id), email, name: (row.name as string | null) ?? null, items });
  }
  return due;
}

/** Názvy položek pro e-mail („Dýňová polévka – 3 l“); vyřazené produkty vynechá. */
async function describeLines(lines: DraftLine[]): Promise<AbandonedCartItem[]> {
  if (lines.length === 0) return [];
  const skus = lines.map((line) => line.sku);
  const result = await db.execute(sql`
    SELECT v.sku, p.name, v.label FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE v.sku = ANY(${skus}::text[])
  `);
  const names = new Map(rowsOf(result).map((row) => [String(row.sku), row.label ? `${row.name} – ${row.label}` : String(row.name)]));
  return lines.filter((line) => names.has(line.sku)).map((line) => ({ name: names.get(line.sku) as string, quantity: line.quantity }));
}

/** Zabere připomínku (jen jednou); false = už ji vzal jiný běh. */
export async function claimAbandonedCart(id: string): Promise<boolean> {
  const result = await db.execute(sql`UPDATE abandoned_carts SET reminded_at = now() WHERE id = ${id}::uuid AND reminded_at IS NULL RETURNING id`);
  return rowsOf(result).length === 1;
}

export async function releaseAbandonedCart(id: string): Promise<void> {
  await db.execute(sql`UPDATE abandoned_carts SET reminded_at = NULL WHERE id = ${id}::uuid`);
}

/** Řádky košíku pro obnovení z odkazu v e-mailu. */
export async function loadDraftLines(id: string): Promise<DraftLine[] | null> {
  if (!(await tableReady())) return null;
  const result = await db.execute(sql`SELECT lines FROM abandoned_carts WHERE id = ${id}::uuid`);
  const row = rowsOf(result)[0];
  return row ? cleanDraftLines(row.lines) : null;
}

/** Uložené košíky mažeme nejpozději po 30 dnech (zásady ochrany osobních údajů). */
export async function purgeOldDrafts(): Promise<void> {
  if (!(await tableReady())) return;
  await db.execute(sql`DELETE FROM abandoned_carts WHERE updated_at < now() - interval '30 days'`);
}
