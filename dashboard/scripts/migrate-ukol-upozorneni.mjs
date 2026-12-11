// Úkoly – komu upozornění při splnění (Lucie 11. 12. 2026) — hlídaná migrace 0103 při buildu
// na Vercelu, stejný princip jako migrate-eshop-billing.mjs: sloupec chybí → přidá (výchozí
// 'jarin' = beze změny pro stávající úkoly); už je → nic. Preview na produkční DB → nic.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";

const PRODUCTION_TIMELINE = "70a96b3677653646e65343cae8e27182"; // ověřeno read-only 27. 10. 2026
const env = process.env.VERCEL_ENV;

if (env !== "production" && env !== "preview") {
  console.log("Task notify migration: skipped outside Vercel Production/Preview.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) throw new Error("Task notify migration: DATABASE_URL is missing.");

const sql = neon(process.env.DATABASE_URL);
const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
  console.log("Task notify migration: Preview build points to the PRODUCTION database — skipped, nothing changed.");
  process.exit(0);
}

const [{ n }] = await sql.query(
  `select count(*)::int as n from information_schema.columns
    where table_schema = 'public' and table_name = 'work_tasks' and column_name = 'notify_on_done'`,
);
if (n === 1) {
  console.log(`Task notify migration (${env}): 0103 already applied.`);
} else {
  const text = await readFile(fileURLToPath(new URL("../drizzle/0103_ukol_upozorneni.sql", import.meta.url)), "utf8");
  const statements = text.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
  await sql.transaction((tx) => statements.map((s) => tx.query(s)));
  console.log(`Task notify migration (${env}): schema 0103 applied (work_tasks.notify_on_done).`);
}
