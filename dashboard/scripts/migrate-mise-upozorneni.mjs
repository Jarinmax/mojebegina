// Upozornění z Misí — migrace 0088 při buildu na Vercelu (Lucie 5. 12. 2026).
// Vytvoří tabulky app_kv a mise_push_log a JEDNOU vygeneruje VAPID klíče do app_kv
// (když už jsou, nic nemění). Stejný princip jako ostatní scripts/migrate-*.mjs.
//   • Preview: jen na Neon větvi Preview (DATABASE_URL na produkční timeline → nic).
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";
import { generateVAPIDKeys } from "web-push";

const PRODUCTION_TIMELINE = "70a96b3677653646e65343cae8e27182";
const statementsOf = (text) =>
  text
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

export async function runMiseUpozorneni0088() {
  const env = process.env.VERCEL_ENV;
  if (env !== "production" && env !== "preview") {
    console.log("Mise upozorneni 0088: skipped outside Vercel Production/Preview.");
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("Mise upozorneni 0088: DATABASE_URL is missing.");
  const sql = neon(process.env.DATABASE_URL);
  const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
  if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
    console.log("Mise upozorneni 0088: Preview build points to the PRODUCTION database — skipped, nothing changed.");
    return;
  }
  const statements = statementsOf(await readFile(fileURLToPath(new URL("../drizzle/0088_mise_upozorneni.sql", import.meta.url)), "utf8"));
  await sql.transaction((tx) => statements.map((s) => tx.query(s)));
  const keys = generateVAPIDKeys();
  await sql.query(
    `INSERT INTO app_kv (key, value) VALUES ('vapid_public', $1), ('vapid_private', $2) ON CONFLICT (key) DO NOTHING`,
    [keys.publicKey, keys.privateKey],
  );
  console.log(`Mise upozorneni 0088 (${env}): tables ready, VAPID keys present.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runMiseUpozorneni0088();
}
