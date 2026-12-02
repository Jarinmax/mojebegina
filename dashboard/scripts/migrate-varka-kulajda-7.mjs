// Oprava várky Kulajda (Jirka, 7 begin) — migrace 0078 při buildu na Vercelu.
// Stejný princip jako migrate-postup-dynova-polevka.mjs; mění jen jednu várku, jen pokud má pořád 6.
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

export async function runVarkaFix0078() {
  const env = process.env.VERCEL_ENV;
  if (env !== "production" && env !== "preview") {
    console.log("Varka fix 0078: skipped outside Vercel Production/Preview.");
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("Varka fix 0078: DATABASE_URL is missing.");
  const sql = neon(process.env.DATABASE_URL);
  const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
  if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
    console.log("Varka fix 0078: Preview build points to the PRODUCTION database — skipped, nothing changed.");
    return;
  }
  const [{ present }] = await sql.query(`SELECT to_regclass('public.production_runs') IS NOT NULL AS present`);
  if (!present) {
    console.log("Varka fix 0078: production_runs table missing — skipped.");
    return;
  }
  const statements = statementsOf(await readFile(fileURLToPath(new URL("../drizzle/0078_kulajda_jirka_7.sql", import.meta.url)), "utf8"));
  await sql.transaction((tx) => statements.map((s) => tx.query(s)));
  console.log(`Varka fix 0078 (${env}): 0078 applied (only if the run still had 6).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runVarkaFix0078();
}
