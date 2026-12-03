// Ceník pro obchodníka přes konektor (požadavek Jardy 2. 12. 2026): Jarda
// (jen Obchod/CRM) se přes MCP zeptá na ceny a dostane konečné ceny e-shopu.
// PGlite se všemi migracemi a katalogem sirupů a polévek jako v Production.
// Navíc: požadavek zadaný přes asistenta nese jméno žadatele bez „(přes ChatGPT)“.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";

const holder = vi.hoisted(() => {
  process.env.E2E_CATALOG_SQL = "31_sirupy.sql,41_polevky.sql";
  return { db: null as unknown };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ get db() { return holder.db; } }));
vi.mock("@/lib/auth/server", () => ({ sessionAuth: { getSession: async () => ({ data: null }) } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/appOrigin", () => ({ getAppOrigin: async () => "https://moje.begina.cz" }));

const VINER = "de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c";
const BLAHOUT = "06240ac4-c050-47ea-998c-6c81389edf9f";
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const CLIENT = "chatgpt-mojebegina";
const DRIZZLE_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../drizzle");

type Result = { isError?: boolean; content: Array<{ text: string }>; structuredContent: Record<string, unknown> };

describe("Ceník přes konektor pro obchodníka", { timeout: 120_000 }, () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let db: any, config: any, store: typeof import("../oauthStore"), mcp: typeof import("../mcp/server");

  async function connect(userId: string, role: "ADMIN" | "EXECUTIVE", write: boolean) {
    const code = await store.issueAuthorizationCode(db, { userId, systemRole: role, clientId: CLIENT, write, redirectUri: REDIRECT, codeChallenge: CHALLENGE });
    const tokens = await store.exchangeAuthorizationCode(db, { clientId: CLIENT, code, redirectUri: REDIRECT, codeVerifier: VERIFIER });
    if (!tokens.ok) throw new Error(tokens.description);
    const session = await store.resolveAccessToken(db, config, tokens.body.access_token);
    if (!session) throw new Error("token neplatí");
    return session;
  }

  beforeAll(async () => {
    await import("../../../scripts/eshop-e2e/neon-http-pglite.mjs");
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const schema = await import("@/lib/db/schema");
    db = drizzle(neon("postgresql://u:p@ep-test.neon.tech/neondb"), { schema });
    holder.db = db;
    for (const statement of readFileSync(join(DRIZZLE_DIR, "0082_pozadavky.sql"), "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await db.execute(sql.raw(statement));
    }
    await db.execute(sql.raw(`INSERT INTO user_roles (user_id, system_role) VALUES ('${VINER}', 'ADMIN'), ('${BLAHOUT}', 'EXECUTIVE')`));
    await db.execute(sql.raw(`INSERT INTO user_profiles (user_id, name, email) VALUES ('${VINER}', 'Jaroslav Viner', 'v@example.cz'), ('${BLAHOUT}', 'Jaroslav Blahout', 'b@example.cz')`));
    const { agentConfig } = await import("../config");
    config = agentConfig({
      MCP_ISSUER: "https://moje.begina.cz",
      MCP_OAUTH_CLIENT_ID: CLIENT,
      MCP_OAUTH_CLIENT_SECRET: "s".repeat(40),
      MCP_OAUTH_REDIRECT_URIS: REDIRECT,
      MCP_ALLOWED_USER_IDS: `${VINER},${BLAHOUT}`,
      MCP_ALLOW_WRITE: "on",
    })!;
    store = await import("../oauthStore");
    mcp = await import("../mcp/server");
  });

  it("Jarda má get_price_list v nabídce a dostane konečné ceny e-shopu i s filtrem", async () => {
    const jarda = await connect(BLAHOUT, "EXECUTIVE", false);
    expect(mcp.agentMcpServer(db, jarda, config).listTools().map((t) => t.name)).toContain("get_price_list");

    const all = (await mcp.callAgentTool(db, jarda, config, "get_price_list", {})) as Result;
    expect(all.isError).toBeFalsy();
    const products = all.structuredContent.products as Array<{ name: string; category: string; url: string; packages: Array<{ package: string; priceKc: number }> }>;
    const { rows } = await db.execute(sql.raw(`SELECT count(DISTINCT p.id)::int AS n FROM products p JOIN product_variants v ON v.product_id = p.id AND v.is_active WHERE p.is_active`));
    expect(products.length).toBe(rows[0].n);
    expect(products.length).toBeGreaterThan(5);

    // ceny přesně jako v databázi e-shopu
    const sample = products[0];
    const { rows: dbPrices } = await db.execute(
      sql`SELECT v.price_b2c_kc AS price FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.name = ${sample.name} AND v.is_active ORDER BY v.sort_order, v.sku`
    );
    expect(sample.packages.map((p) => p.priceKc)).toEqual(dbPrices.map((r: { price: number }) => Number(r.price)));
    expect(sample.url).toMatch(/^https:\/\/begina\.cz\/produkt\//);

    const zazvor = (await mcp.callAgentTool(db, jarda, config, "get_price_list", { query: "zazvor" })) as Result;
    const names = (zazvor.structuredContent.products as Array<{ name: string }>).map((p) => p.name);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => /zázvor/i.test(n))).toBe(true);

    // nic interního ve výstupu
    expect(JSON.stringify(all.structuredContent)).not.toMatch(/nákupn|marž|receptur/i);
  });

  it("Jarda má get_product_info: přehled bez filtru, detail (složení, alergeny, skladování) pro konkrétní produkt", async () => {
    const jarda = await connect(BLAHOUT, "EXECUTIVE", false);
    expect(mcp.agentMcpServer(db, jarda, config).listTools().map((t) => t.name)).toContain("get_product_info");

    const all = (await mcp.callAgentTool(db, jarda, config, "get_product_info", {})) as Result;
    expect(all.isError).toBeFalsy();
    const overview = all.structuredContent.products as Array<Record<string, unknown>>;
    expect(overview.length).toBeGreaterThan(5);
    expect(overview[0]).not.toHaveProperty("ingredients");

    const { rows } = await db.execute(sql.raw(`SELECT p.name, p.ingredients FROM products p JOIN product_variants v ON v.product_id = p.id AND v.is_active WHERE p.is_active AND p.ingredients IS NOT NULL ORDER BY p.name LIMIT 1`));
    const target = rows[0] as { name: string; ingredients: string };
    const one = (await mcp.callAgentTool(db, jarda, config, "get_product_info", { query: target.name })) as Result;
    const hit = (one.structuredContent.products as Array<Record<string, unknown>>).find((p) => p.name === target.name)!;
    expect(hit.ingredients).toBe(target.ingredients);
    expect(hit).toHaveProperty("allergens");
    expect(hit).toHaveProperty("storage");
    expect(hit).toHaveProperty("shelfLife");
    expect(hit).toHaveProperty("preparationAndServing");
    // žádná data z receptur
    expect(JSON.stringify(one.structuredContent)).not.toMatch(/recipe_|gramáž|nákupn|marž/i);
  });

  it("požadavek přes asistenta nese jméno žadatele bez přípony asistenta", async () => {
    const jarda = await connect(BLAHOUT, "EXECUTIVE", true);
    const res = (await mcp.callAgentTool(db, jarda, config, "submit_request", { title: "Ceník v konektoru", idempotency_key: "req-test-0001" })) as Result;
    expect(res.isError).toBeFalsy();
    const { rows } = await db.execute(sql.raw(`SELECT requester_name, via FROM team_requests`));
    expect(rows).toEqual([{ requester_name: "Jaroslav Blahout", via: "assistant" }]);
  });
});
