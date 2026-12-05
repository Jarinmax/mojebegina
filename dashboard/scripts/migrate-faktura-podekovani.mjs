// Poděkování za zaplacenou fakturu — migrace 0087 při buildu na Vercelu (Lucie 5. 12. 2026).
// Stejný princip jako ostatní scripts/migrate-*.mjs; nic se nemaže ani nepřepisuje.
//   • Preview: jen na Neon větvi Preview (DATABASE_URL na produkční timeline → nic).
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";

const PRODUCTION_TIMELINE = "70a96b3677653646e65343cae8e27182"; // ověřeno read-only 27. 10. 2026
export const statementsOf = (text) =>
  text
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

export async function runFakturaPodekovani0087() {
  const env = process.env.VERCEL_ENV;
  if (env !== "production" && env !== "preview") {
    console.log("Faktura podekovani 0087: skipped outside Vercel Production/Preview.");
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("Faktura podekovani 0087: DATABASE_URL is missing.");
  const sql = neon(process.env.DATABASE_URL);
  const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
  if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
    console.log("Faktura podekovani 0087: Preview build points to the PRODUCTION database — skipped, nothing changed.");
    return;
  }
  const [{ present }] = await sql.query(`SELECT to_regclass('public.own_invoice_documents') IS NOT NULL AS present`);
  if (!present) {
    console.log("Faktura podekovani 0087: own_invoice_documents table missing — skipped.");
    return;
  }
  const statements = statementsOf(await readFile(fileURLToPath(new URL("../drizzle/0087_faktura_podekovani.sql", import.meta.url)), "utf8"));
  await sql.transaction((tx) => statements.map((s) => tx.query(s)));
  console.log(`Faktura podekovani 0087 (${env}): 0087 applied (idempotent).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runFakturaPodekovani0087();
}
