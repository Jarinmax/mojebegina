// Poslední nasazená verze (Lucie 11. 12. 2026) — při buildu na Vercelu (Production)
// zapíše commit do app_release. Otevřené stránky starší verze to přes /api/version
// poznají i tehdy, když je Vercel drží na staré verzi (skew protection), a samy se obnoví.
import { neon } from "@neondatabase/serverless";

const env = process.env.VERCEL_ENV;
const version = process.env.VERCEL_GIT_COMMIT_SHA;
if (env !== "production" || !version) {
  console.log("App release: skipped outside Vercel Production.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) throw new Error("App release: DATABASE_URL is missing.");
const sql = neon(process.env.DATABASE_URL);
await sql.query(
  `CREATE TABLE IF NOT EXISTS app_release (id int PRIMARY KEY DEFAULT 1, version text NOT NULL, deployed_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT app_release_single CHECK (id = 1))`,
);
await sql.query(
  `INSERT INTO app_release (id, version, deployed_at) VALUES (1, $1, now()) ON CONFLICT (id) DO UPDATE SET version = EXCLUDED.version, deployed_at = now()`,
  [version],
);
console.log(`App release: ${version.slice(0, 7)} recorded.`);
