// Balení jen pro Lucii (Lucie 7. 12. 2026): doprodej starších sirupů 650 ml.
// product_variants.internal_only = true → zákazník je nevidí ani neobjedná.
// Vidí je jen prohlížeč, kde Lucie jednou otevřela tajný odkaz
// begina.cz/?interni=<kód> (cookie na 400 dní, ověřuje server –
// internalAccessServer.ts; kód není v kódu prohlížeče).
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/lib/db/schema";

type AnyDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export { INTERNAL_COOKIE, INTERNAL_PARAM } from "./internalAccessShared";

function isMissingSchema(error: unknown): boolean {
  for (let e = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (code === "42703" || code === "42P01") return true;
  }
  return false;
}

/** SKU balení jen pro Lucii. Bez sloupce internal_only (před migrací 0097) prázdné. */
export async function loadInternalSkus(db: AnyDb): Promise<Set<string>> {
  try {
    const result = await db.execute<{ sku: string }>(sql`SELECT sku FROM product_variants WHERE internal_only`);
    const rows = (result as unknown as { rows?: Array<{ sku: string }> }).rows ?? (result as unknown as Array<{ sku: string }>);
    return new Set(rows.map((r) => r.sku));
  } catch (error) {
    if (!isMissingSchema(error)) throw error;
    return new Set();
  }
}
