// Organizér 1.0 — hlídaná migrace 0077 (organizer_docs) při buildu na Vercelu,
// stejný princip jako migrate-work-tasks.mjs: Production i Preview (jen na větvi
// Preview, nikdy na produkční timeline), jinde nic. Jen CREATE TABLE IF NOT EXISTS.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const PRODUCTION_TIMELINE = "70a96b3677653646e65343cae8e27182";
const env = process.env.VERCEL_ENV;
if (env !== "production" && env !== "preview") {
  console.log("Organizer migration: skipped outside Vercel Production/Preview.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) throw new Error("Organizer migration: DATABASE_URL is missing.");
const sql = neon(process.env.DATABASE_URL);
const [{ timeline }] = await sql.query(`SELECT current_setting('neon.timeline_id', true) AS timeline`);
if (env === "preview" && timeline === PRODUCTION_TIMELINE) {
  console.log("Organizer migration: Preview build points to the PRODUCTION database — skipped.");
  process.exit(0);
}
const [{ exists }] = await sql.query(`select to_regclass('public.organizer_docs') is not null as exists`);
if (exists) {
  console.log(`Organizer migration (${env}): 0077 already applied.`);
} else {
  const text = await readFile(fileURLToPath(new URL("../drizzle/0077_organizer.sql", import.meta.url)), "utf8");
  const statements = text.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
  await sql.transaction((tx) => statements.map((s) => tx.query(s)));
  console.log(`Organizer migration (${env}): schema 0077 applied.`);
}
