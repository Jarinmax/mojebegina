// Vlastní prodeje prodejce — hlídaná migrace 0080 (seller_sales) při buildu na Vercelu, stejný princip jako ostatní
// scripts/migrate-*.mjs. Jen SCHÉMA (prázdné tabulky).
//   • tabulky už jsou → nic; tabulka chybí → založí se,
//   • Preview: jen na Neon větvi Preview (DATABASE_URL na produkční timeline →
//     nic se nezmění). Jinde (lokálně, testy) nic.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";

const PRODUCTION_TIMELINE = "70a96b3677653646e65343cae8e27182"; // ověřeno read-only 27. 10. 2026
export const SALES_TABLES = ["seller_sales"];
export const statementsOf = (text) =>
  text
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

export async function runSellerSalesMigration() {
  const env = process.env.VERCEL_ENV;
  if (env !== "production" && env !== "preview") {
    console.log("Seller sales migration: skipped outside Vercel Production/Preview.");
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("Seller sales migration: DATABASE_URL is missing.");

  const sql = neon(process.env.DATABASE_URL);
  const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
  if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
    console.log("Seller sales migration: Preview build points to the PRODUCTION database — skipped, nothing changed.");
    return;
  }

  const existing = await sql.query(
    `select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1::text[])`,
    [SALES_TABLES],
  );
  if (existing.length === 0) {
    const statements = statementsOf(await readFile(fileURLToPath(new URL("../drizzle/0080_vlastni_prodeje.sql", import.meta.url)), "utf8"));
    await sql.transaction((tx) => statements.map((s) => tx.query(s)));
    console.log(`Seller sales migration (${env}): schema 0080 applied.`);
  } else if (existing.length !== SALES_TABLES.length) {
    throw new Error(`Seller sales migration: partial schema detected (${existing.map((r) => r.table_name).join(", ")}); stopping safely.`);
  } else {
    console.log(`Seller sales migration (${env}): 0080 already applied.`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runSellerSalesMigration();
}
