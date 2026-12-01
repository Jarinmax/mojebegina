// Postup Dýňové polévky — migrace 0076 při buildu na Vercelu (jen když recept postup ještě nemá).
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

export async function runRecipeProcedure0076() {
  const env = process.env.VERCEL_ENV;
  if (env !== "production" && env !== "preview") {
    console.log("Recipe procedure 0076: skipped outside Vercel Production/Preview.");
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("Recipe procedure 0076: DATABASE_URL is missing.");
  const sql = neon(process.env.DATABASE_URL);
  const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
  if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
    console.log("Recipe procedure 0076: Preview build points to the PRODUCTION database — skipped, nothing changed.");
    return;
  }
  const [{ present }] = await sql.query(`SELECT to_regclass('public.recipes') IS NOT NULL AS present`);
  if (!present) {
    console.log("Recipe procedure 0076: recipes table missing — skipped.");
    return;
  }
  const statements = statementsOf(await readFile(fileURLToPath(new URL("../drizzle/0076_postup_dynova_polevka.sql", import.meta.url)), "utf8"));
  await sql.transaction((tx) => statements.map((s) => tx.query(s)));
  console.log(`Recipe procedure 0076 (${env}): 0076 applied (only if procedure was empty).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runRecipeProcedure0076();
}
