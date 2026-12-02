// Vlastní prodeje na Jardově kartě (rozhodnutí Jaroslava Vinera 2. 12. 2026):
//   • Jarda zapíše, co ten den sám prodal (Begina, kapsička…) — datum, balení
//     z katalogu (nebo jiná položka), počet, cena za kus, komu zákazník
//     zaplatil (Begině / v bistru), případně jeho zákazníka,
//   • balení s hlídaným počtem kusů se hned odepíše ze skladu (ve stejném
//     dotazu jako zápis prodeje; odepíše se nejvýš to, co zbývá),
//   • odměna 10 % se počítá až z prodeje potvrzeného vedením (Viner, Lucie);
//     zapíše-li prodej vedení, je potvrzený hned,
//   • zamítnutí (vedení), stažení nepotvrzeného prodeje (Jarda) nebo zrušení
//     potvrzeného prodeje (vedení, oprava chyby) vrátí odepsané kusy na sklad.
//     Nic se nemaže.
import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leads, products, productVariants } from "@/lib/db/schema";
import { stockTrackingReady } from "@/lib/eshop/variantStock";
import { getAuthContext } from "./authContext";
import { ForbiddenError, UnauthenticatedError } from "./errors";
import { canViewJardaRewards, isJardaCardManager, JARDA_USER_ID, loadJardaOwnSales } from "./jardaRewards";
import { leadDisplayName } from "./leadValidation";
import { pragueDateString } from "./pragueTime";
import { isCountedSale, validateSale } from "./sellerSalesValidation";

async function requireAccess() {
  const ctx = await getAuthContext();
  if (!ctx) throw new UnauthenticatedError();
  if (!canViewJardaRewards(ctx)) throw new ForbiddenError();
  return { ctx, isManager: isJardaCardManager(ctx) };
}

const rowsOf = <T>(result: unknown): T[] => (result as { rows?: T[] }).rows ?? [];

export type SaleVariantOption = { id: string; name: string; priceKc: number; stockQty: number | null };

/** Balení k výběru ve formuláři: aktivní produkty a balení, cena = koncová cena e-shopu. */
async function variantOptions(): Promise<SaleVariantOption[]> {
  const tracked = await stockTrackingReady(db);
  const result = await db.execute<{ id: string; product: string; label: string | null; price: number; stock_qty: number | null }>(
    tracked
      ? sql`SELECT v.id, p.name AS product, v.label, v.price_b2c_kc AS price, v.stock_qty
            FROM product_variants v JOIN products p ON p.id = v.product_id
            WHERE v.is_active AND p.is_active ORDER BY p.name, v.sort_order, v.label`
      : sql`SELECT v.id, p.name AS product, v.label, v.price_b2c_kc AS price, NULL::int AS stock_qty
            FROM product_variants v JOIN products p ON p.id = v.product_id
            WHERE v.is_active AND p.is_active ORDER BY p.name, v.sort_order, v.label`
  );
  return rowsOf<{ id: string; product: string; label: string | null; price: number; stock_qty: number | null }>(result).map((r) => ({
    id: r.id,
    name: `${r.product}${r.label ? ` ${r.label}` : ""}`,
    priceKc: Number(r.price),
    stockQty: r.stock_qty === null ? null : Number(r.stock_qty),
  }));
}

export async function getOwnSalesView() {
  const { isManager } = await requireAccess();
  const [sales, variants, leadRows] = await Promise.all([
    loadJardaOwnSales(),
    variantOptions(),
    db
      .select({ id: leads.id, companyName: leads.companyName, contactName: leads.contactName, contactEmail: leads.contactEmail, contactPhone: leads.contactPhone })
      .from(leads)
      .where(eq(leads.ownerUserId, JARDA_USER_ID)),
  ]);
  const customers = leadRows
    .map((l) => ({ id: l.id, name: leadDisplayName(l) }))
    .sort((a, b) => a.name.localeCompare(b.name, "cs"));
  return {
    isManager,
    today: pragueDateString(),
    variants,
    customers,
    pending: sales.filter((s) => s.confirmedAt === null && s.rejectedAt === null),
    confirmed: sales.filter(isCountedSale).slice(0, 30),
  };
}

export type OwnSalesView = Awaited<ReturnType<typeof getOwnSalesView>>;
export type OwnSaleResult = { ok: true; message: string } | { ok: false; error: string };

export async function recordOwnSale(input: {
  soldOn: string;
  variantId: string | null;
  itemName: string;
  quantity: number;
  unitPriceKc: number;
  paidTo: string;
  leadId: string | null;
  customerNote: string;
  note: string;
}): Promise<OwnSaleResult> {
  const { ctx, isManager } = await requireAccess();

  let itemName = input.itemName.trim().slice(0, 200);
  let tracked = false;
  if (input.variantId) {
    const [variant] = await db
      .select({ product: products.name, label: productVariants.label })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(eq(productVariants.id, input.variantId))
      .limit(1);
    if (!variant) return { ok: false, error: "Neznámé balení." };
    itemName = `${variant.product}${variant.label ? ` ${variant.label}` : ""}`;
    tracked = await stockTrackingReady(db);
  }

  const quantity = Number(input.quantity);
  const unitPriceKc = Number(input.unitPriceKc);
  const error = validateSale({ soldOn: input.soldOn, quantity, unitPriceKc, paidTo: input.paidTo, itemName }, pragueDateString());
  if (error) return { ok: false, error };

  if (input.leadId) {
    const [lead] = await db.select({ ownerUserId: leads.ownerUserId }).from(leads).where(eq(leads.id, input.leadId)).limit(1);
    if (!lead || lead.ownerUserId !== JARDA_USER_ID) return { ok: false, error: "Zákazník nepatří prodejci." };
  }

  const leadId = input.leadId || null;
  const customerNote = leadId ? null : input.customerNote.trim().slice(0, 200) || null;
  const note = input.note.trim().slice(0, 500) || null;
  const confirmedAt = isManager ? sql`now()` : sql`NULL`;
  const confirmedBy = isManager ? ctx.userId : null;
  const values = sql`${JARDA_USER_ID}, ${input.soldOn}::date, ${input.variantId}::uuid, ${itemName}, ${quantity}::int, ${unitPriceKc}::int,
    ${quantity * unitPriceKc}::int, ${input.paidTo}, ${leadId}::uuid, ${customerNote}, ${note}`;

  // Zápis prodeje a odpis kusů v jednom dotazu — buď obojí, nebo nic.
  const result = tracked
    ? await db.execute<{ id: string; stock_deducted: number }>(sql`
        WITH cur AS (
          SELECT id, stock_qty FROM product_variants WHERE id = ${input.variantId}::uuid AND stock_qty IS NOT NULL FOR UPDATE
        ), upd AS (
          UPDATE product_variants v
          SET stock_qty = GREATEST(v.stock_qty - ${quantity}::int, 0), sold_out = v.stock_qty - ${quantity}::int <= 0, updated_at = now()
          FROM cur WHERE v.id = cur.id
          RETURNING v.id, cur.stock_qty AS before, v.stock_qty AS after
        ), log AS (
          INSERT INTO eshop_stock_adjustments (variant_id, quantity_before, quantity_after, reason, author_user_id, author_name)
          SELECT id, before, after, ${`Vlastní prodej Jardy (${input.soldOn})`}, ${ctx.userId}, ${ctx.name} FROM upd
        )
        INSERT INTO seller_sales (seller_user_id, sold_on, variant_id, item_name, quantity, unit_price_kc, total_kc, paid_to, lead_id,
          customer_note, note, stock_deducted, created_by, confirmed_at, confirmed_by)
        VALUES (${values}, COALESCE((SELECT before - after FROM upd), 0), ${ctx.userId}, ${confirmedAt}, ${confirmedBy})
        RETURNING id, stock_deducted`)
    : await db.execute<{ id: string; stock_deducted: number }>(sql`
        INSERT INTO seller_sales (seller_user_id, sold_on, variant_id, item_name, quantity, unit_price_kc, total_kc, paid_to, lead_id,
          customer_note, note, stock_deducted, created_by, confirmed_at, confirmed_by)
        VALUES (${values}, 0, ${ctx.userId}, ${confirmedAt}, ${confirmedBy})
        RETURNING id, stock_deducted`);
  const [row] = rowsOf<{ id: string; stock_deducted: number }>(result);
  if (!row) return { ok: false, error: "Prodej se nepodařilo zapsat." };

  const deducted = Number(row.stock_deducted);
  const stockNote = tracked && deducted > 0 ? ` Ze skladu odepsáno ${deducted} ks${deducted < quantity ? " (víc kusů skladem nebylo)" : ""}.` : "";
  return { ok: true, message: `${isManager ? "Prodej zapsán a potvrzen." : "Prodej zapsán, čeká na potvrzení vedením."}${stockNote}` };
}

/** Vedení potvrdí Jardův prodej — teprve pak se z něj počítá odměna. */
export async function confirmOwnSale(saleId: string): Promise<OwnSaleResult> {
  const { ctx, isManager } = await requireAccess();
  if (!isManager) throw new ForbiddenError();
  const result = await db.execute<{ id: string }>(sql`
    UPDATE seller_sales SET confirmed_at = now(), confirmed_by = ${ctx.userId}
    WHERE id = ${saleId}::uuid AND seller_user_id = ${JARDA_USER_ID} AND confirmed_at IS NULL AND rejected_at IS NULL
    RETURNING id`);
  return rowsOf(result).length ? { ok: true, message: "Prodej potvrzen." } : { ok: false, error: "Prodej k potvrzení nenalezen." };
}

/**
 * Zamítnutí / zrušení (vedení — i potvrzeného prodeje) nebo stažení vlastního
 * nepotvrzeného prodeje (Jarda). Odepsané kusy se vrátí na sklad.
 */
export async function cancelOwnSale(saleId: string): Promise<OwnSaleResult> {
  const { ctx, isManager } = await requireAccess();
  const scope = isManager ? sql`` : sql`AND confirmed_at IS NULL`;
  const tracked = await stockTrackingReady(db);
  const result = tracked
    ? await db.execute<{ id: string; stock_deducted: number }>(sql`
        WITH s AS (
          UPDATE seller_sales SET rejected_at = now(), rejected_by = ${ctx.userId}
          WHERE id = ${saleId}::uuid AND seller_user_id = ${JARDA_USER_ID} AND rejected_at IS NULL ${scope}
          RETURNING id, variant_id, stock_deducted, sold_on
        ), cur AS (
          SELECT v.id, v.stock_qty, s.stock_deducted, s.sold_on FROM product_variants v JOIN s ON s.variant_id = v.id
          WHERE s.stock_deducted > 0 AND v.stock_qty IS NOT NULL FOR UPDATE OF v
        ), upd AS (
          UPDATE product_variants v SET stock_qty = v.stock_qty + cur.stock_deducted, sold_out = false, updated_at = now()
          FROM cur WHERE v.id = cur.id
          RETURNING v.id, cur.stock_qty AS before, v.stock_qty AS after, cur.sold_on
        ), log AS (
          INSERT INTO eshop_stock_adjustments (variant_id, quantity_before, quantity_after, reason, author_user_id, author_name)
          SELECT id, before, after, 'Zrušený vlastní prodej Jardy (' || to_char(sold_on, 'YYYY-MM-DD') || ') – kusy vráceny', ${ctx.userId}, ${ctx.name} FROM upd
        )
        SELECT id, stock_deducted FROM s`)
    : await db.execute<{ id: string; stock_deducted: number }>(sql`
        UPDATE seller_sales SET rejected_at = now(), rejected_by = ${ctx.userId}
        WHERE id = ${saleId}::uuid AND seller_user_id = ${JARDA_USER_ID} AND rejected_at IS NULL ${scope}
        RETURNING id, stock_deducted`);
  const [row] = rowsOf<{ id: string; stock_deducted: number }>(result);
  if (!row) return { ok: false, error: isManager ? "Prodej nenalezen." : "Nepotvrzený prodej nenalezen." };
  const back = Number(row.stock_deducted);
  return { ok: true, message: `Prodej zrušen.${back > 0 ? ` Na sklad vráceno ${back} ks.` : ""}` };
}
