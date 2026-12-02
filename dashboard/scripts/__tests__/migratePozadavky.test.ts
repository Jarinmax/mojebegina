// scripts/migrate-pozadavky.mjs — hlídaná migrace 0082 (tabulka
// team_requests, jen schéma) přes ovladač Neonu nad PGlite.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { runTeamRequestsMigration } from "../migrate-pozadavky.mjs";

const DASHBOARD_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const DRIZZLE_DIR = join(DASHBOARD_ROOT, "drizzle");
const PRODUCTION_TIMELINE = "70a96b3677653646e65343cae8e27182";
const DATABASE_URL = "postgresql://u:p@ep-test.neon.tech/neondb";

type JournalEntry = { idx: number; tag: string };

function journalTags(maxIdx?: number): string[] {
  const journal: { entries: JournalEntry[] } = JSON.parse(readFileSync(join(DRIZZLE_DIR, "meta/_journal.json"), "utf8"));
  return journal.entries.filter((e) => maxIdx === undefined || e.idx <= maxIdx).map((e) => e.tag);
}

async function seedPg(maxIdx?: number): Promise<PGlite> {
  const pg = new PGlite();
  for (const tag of journalTags(maxIdx)) {
    for (const statement of readFileSync(join(DRIZZLE_DIR, `${tag}.sql`), "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await pg.exec(statement);
    }
  }
  return pg;
}

const RAW = Object.fromEntries(Array.from({ length: 20000 }, (_, oid) => [oid, (value: unknown) => value]));

type NeonQuery = { query: string; params?: unknown[] };

async function runQuery(pg: PGlite, { query, params }: NeonQuery) {
  const result = await pg.query(query, params ?? [], { rowMode: "array", parsers: RAW });
  return {
    fields: result.fields.map((field) => ({ name: field.name, dataTypeID: field.dataTypeID })),
    rows: result.rows,
    rowCount: result.affectedRows ?? result.rows.length,
    command: query.trim().split(/\s+/)[0].toUpperCase(),
  };
}

// Stejná pojistka proti souběhu jako v neon-http-pglite.mjs — PGlite má
// jediné spojení, @neondatabase/serverless ale posílá transakci/batch jako
// vlastní HTTP požadavek; bez fronty by souběžné volání prokládalo příkazy.
function mockNeonFetch(pg: PGlite): () => void {
  let queue = Promise.resolve();
  const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task, task);
    queue = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!/^https:\/\/api\.[^/]*neon\.tech\/sql$/.test(url)) return realFetch(input, init);
    return exclusive(async () => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      try {
        let payload;
        if (Array.isArray(body.queries)) {
          await pg.exec("BEGIN");
          try {
            const results = [];
            for (const q of body.queries) results.push(await runQuery(pg, q));
            await pg.exec("COMMIT");
            payload = { results };
          } catch (error) {
            await pg.exec("ROLLBACK");
            throw error;
          }
        } else {
          payload = await runQuery(pg, body);
        }
        return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return new Response(JSON.stringify({ message, code: (error as { code?: string }).code }), { status: 400 });
      }
    });
  }) as typeof fetch;
  return () => {
    globalThis.fetch = realFetch;
  };
}

const present = async (pg: PGlite) =>
  (await pg.query<{ present: boolean }>(`SELECT to_regclass('public.team_requests') IS NOT NULL AS present`)).rows[0].present;

describe("scripts/migrate-pozadavky.mjs", { timeout: 60_000 }, () => {
  let restoreFetch: (() => void) | undefined;
  let originalEnv: { VERCEL_ENV: string | undefined; DATABASE_URL: string | undefined };
  beforeEach(() => {
    originalEnv = { VERCEL_ENV: process.env.VERCEL_ENV, DATABASE_URL: process.env.DATABASE_URL };
  });
  afterEach(() => {
    restoreFetch?.();
    restoreFetch = undefined;
    if (originalEnv.VERCEL_ENV === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = originalEnv.VERCEL_ENV;
    if (originalEnv.DATABASE_URL === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalEnv.DATABASE_URL;
  });

  it("mimo Vercel nic nedělá", async () => {
    delete process.env.VERCEL_ENV;
    await expect(runTeamRequestsMigration()).resolves.toBeUndefined();
  });

  it("produkce: založí prázdnou tabulku s pojistkami, podruhé nic", async () => {
    const pg = await seedPg();
    restoreFetch = mockNeonFetch(pg);
    process.env.VERCEL_ENV = "production";
    process.env.DATABASE_URL = DATABASE_URL;
    await runTeamRequestsMigration();
    expect(await present(pg)).toBe(true);
    await runTeamRequestsMigration();
    expect((await pg.query<{ n: number }>(`SELECT count(*)::int AS n FROM team_requests`)).rows[0].n).toBe(0);
    const insert = (status: string, resolved: boolean, via = "assistant") =>
      pg.query(
        `INSERT INTO team_requests (requester_user_id, requester_name, title, via, status, resolved_at) VALUES ('u', 'Jméno', 'Žádost', $1, $2, ${resolved ? "now()" : "NULL"})`,
        [via, status]
      );
    await expect(insert("open", false)).resolves.toBeTruthy();
    await expect(insert("done", true)).resolves.toBeTruthy();
    await expect(insert("done", false)).rejects.toThrow("team_requests_resolved_check");
    await expect(insert("open", true)).rejects.toThrow("team_requests_resolved_check");
    await expect(insert("waiting", true)).rejects.toThrow("team_requests_status_check");
    await expect(insert("open", false, "email")).rejects.toThrow("team_requests_via_check");
  });

  it("Preview nad produkcí nic nezmění", async () => {
    const prod = await seedPg();
    await prod.exec(`SET neon.timeline_id = '${PRODUCTION_TIMELINE}'`);
    restoreFetch = mockNeonFetch(prod);
    process.env.VERCEL_ENV = "preview";
    process.env.DATABASE_URL = DATABASE_URL;
    await runTeamRequestsMigration();
    expect(await present(prod)).toBe(false);
  });
});
