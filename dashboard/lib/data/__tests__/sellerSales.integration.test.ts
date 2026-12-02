// Vlastní prodeje na Jardově kartě nad skutečným Postgresem (ovladač Neonu →
// PGlite): zápis s odpisem ze skladu, potvrzení vedením, zamítnutí / stažení
// s vrácením kusů, oprávnění a odměna 10 % v přehledu karty. Smyšlená data.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";

const holder = vi.hoisted(() => ({
  db: null as unknown,
  ctx: null as null | {
    userId: string; systemRole: string; grantedRoles: string[]; roleSelectionRequired: boolean; name: string | null; email: string;
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ get db() { return holder.db; } }));
vi.mock("../authContext", () => ({ getAuthContext: async () => holder.ctx }));
vi.mock("@/lib/auth/server", () => ({ sessionAuth: { getSession: async () => ({ data: null }) } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));

const VINER = "de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c";
const BLAHOUT = "06240ac4-c050-47ea-998c-6c81389edf9f";
const LUCIE = "f9f93f03-92b0-4724-becd-c0a3576b5275";
const asViner = () => (holder.ctx = { userId: VINER, systemRole: "ADMIN", grantedRoles: ["ADMIN"], roleSelectionRequired: false, name: "Jaroslav Viner", email: "v@begina.cz" });
const asJarda = () => (holder.ctx = { userId: BLAHOUT, systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Jaroslav Blahout", email: "b@begina.cz" });
const asLucie = () => (holder.ctx = { userId: LUCIE, systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Lucie Königsbergová", email: "l@begina.cz" });
const asOther = () => (holder.ctx = { userId: "user-other", systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Někdo", email: "n@begina.cz" });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const CAT = id(1), PROD = id(2), V_TRACKED = id(3), V_FREE = id(4), L_JARDA = id(5), L_VINER = id(6);
const DRIZZLE_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../drizzle");

describe("Vlastní prodeje Jardy nad DB", { timeout: 120_000 }, () => {
  let ss: typeof import("../sellerSales");
  let jr: typeof import("../jardaRewards");
  let exec: (q: string) => Promise<{ rows: Record<string, unknown>[] }>;
  const stock = async () => Number((await exec(`SELECT stock_qty FROM product_variants WHERE id = '${V_TRACKED}'`)).rows[0].stock_qty);

  beforeAll(async () => {
    await import("../../../scripts/eshop-e2e/neon-http-pglite.mjs");
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const schema = await import("@/lib/db/schema");
    const db = drizzle(neon("postgresql://u:p@ep-test.neon.tech/neondb"), { schema });
    holder.db = db;
    exec = async (q: string) => (await db.execute(sql.raw(q))) as unknown as { rows: Record<string, unknown>[] };
    // Hlídání kusů jako po docs/eshop-production/157 a tabulka z migrace 0080.
    await exec(`ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS stock_qty integer CHECK (stock_qty IS NULL OR stock_qty >= 0)`);
    await exec(`CREATE TABLE IF NOT EXISTS eshop_stock_reservations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
      variant_id uuid NOT NULL REFERENCES product_variants(id), quantity integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), released_at timestamptz)`);
    await exec(`CREATE TABLE IF NOT EXISTS eshop_stock_adjustments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), variant_id uuid NOT NULL REFERENCES product_variants(id),
      quantity_before integer, quantity_after integer NOT NULL, reason text NOT NULL, author_user_id text, author_name text, created_at timestamptz NOT NULL DEFAULT now())`);
    for (const statement of readFileSync(join(DRIZZLE_DIR, "0080_vlastni_prodeje.sql"), "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await exec(statement);
    }
    await exec(`INSERT INTO product_categories (id, slug, name) VALUES ('${CAT}', 'test-prodeje', 'Test')`);
    await exec(`INSERT INTO products (id, category_id, slug, name) VALUES ('${PROD}', '${CAT}', 'test-sirup', 'Testovací sirup')`);
    await exec(`INSERT INTO product_variants (id, product_id, sku, label, price_b2c_kc, stock_qty) VALUES
      ('${V_TRACKED}', '${PROD}', 'test-sirup-650', '650 ml', 199, 3),
      ('${V_FREE}', '${PROD}', 'test-sirup-1l', '1 l', 299, NULL)`);
    await exec(`INSERT INTO leads (id, contact_name, source, stage, owner_user_id) VALUES
      ('${L_JARDA}', 'Kavárna U Testu', 'existing_database', 'contacted', '${BLAHOUT}'),
      ('${L_VINER}', 'Cizí kontakt', 'existing_database', 'contacted', '${VINER}')`);
    ss = await import("../sellerSales");
    jr = await import("../jardaRewards");
  });

  it("cizí uživatel kartu nevidí ani nezapíše", async () => {
    asOther();
    await expect(ss.getOwnSalesView()).rejects.toThrow();
    await expect(ss.recordOwnSale({ soldOn: "2026-01-05", variantId: V_FREE, itemName: "", quantity: 1, unitPriceKc: 299, paidTo: "begina", leadId: null, customerNote: "", note: "" })).rejects.toThrow();
  });

  it("Jarda zapíše prodej: kusy se hned odepíšou, odměna čeká na potvrzení vedením", async () => {
    asJarda();
    const view = await ss.getOwnSalesView();
    expect(view.isManager).toBe(false);
    expect(view.variants.filter((v) => v.id === V_TRACKED || v.id === V_FREE)).toEqual([
      { id: V_FREE, name: "Testovací sirup 1 l", priceKc: 299, stockQty: null },
      { id: V_TRACKED, name: "Testovací sirup 650 ml", priceKc: 199, stockQty: 3 },
    ]);
    expect(view.customers).toEqual([{ id: L_JARDA, name: "Kavárna U Testu" }]);

    expect(await ss.recordOwnSale({ soldOn: "2026-01-05", variantId: V_TRACKED, itemName: "", quantity: 2, unitPriceKc: 199, paidTo: "bistro", leadId: L_VINER, customerNote: "", note: "" }))
      .toEqual({ ok: false, error: "Zákazník nepatří prodejci." });
    expect(await ss.recordOwnSale({ soldOn: "2026-01-05", variantId: V_TRACKED, itemName: "", quantity: 2, unitPriceKc: 199, paidTo: "bistro", leadId: L_JARDA, customerNote: "", note: "ochutnávka" }))
      .toEqual({ ok: true, message: "Prodej zapsán, čeká na potvrzení vedením. Ze skladu odepsáno 2 ks." });
    expect(await stock()).toBe(1);
    const log = (await exec(`SELECT quantity_before, quantity_after, author_user_id FROM eshop_stock_adjustments WHERE variant_id = '${V_TRACKED}'`)).rows;
    expect(log).toEqual([{ quantity_before: 3, quantity_after: 1, author_user_id: BLAHOUT }]);

    const after = await ss.getOwnSalesView();
    expect(after.pending.map((s) => [s.itemName, s.quantity, s.totalKc, s.paidTo, s.customer, s.stockDeducted])).toEqual([
      ["Testovací sirup 650 ml", 2, 398, "bistro", "Kavárna U Testu", 2],
    ]);
    expect(after.confirmed).toEqual([]);
    expect((await jr.getJardaRewardsView()).summary).toMatchObject({ ownSalesKc: 0, ownSalesRewardKc: 0, earnedKc: 0 });
    expect(await jr.countPendingRewardProposals()).toBe(1);
    await expect(ss.confirmOwnSale(after.pending[0].id)).rejects.toThrow();
  });

  it("vedení (Lucie) potvrdí → 10 % v odměně a v měsíčním vyúčtování", async () => {
    asLucie();
    const [pending] = (await ss.getOwnSalesView()).pending;
    expect(await ss.confirmOwnSale(pending.id)).toEqual({ ok: true, message: "Prodej potvrzen." });
    expect(await ss.confirmOwnSale(pending.id)).toMatchObject({ ok: false });
    const v = await jr.getJardaRewardsView();
    expect(v.summary).toMatchObject({ ownSalesKc: 398, ownSalesRewardKc: 39.8, earnedKc: 39.8, remainingKc: 39.8 });
    expect(v.statements.map((s) => [s.month, s.totalKc, s.lines.map((l) => l.kind)])).toEqual([["2026-01", 39.8, ["own_sale"]]]);
    asJarda();
    // potvrzený prodej Jarda stáhnout nemůže
    expect(await ss.cancelOwnSale(pending.id)).toEqual({ ok: false, error: "Nepotvrzený prodej nenalezen." });
  });

  it("víc kusů, než je skladem: odepíše se, co zbývá; stažení vrátí přesně odepsané", async () => {
    asJarda();
    expect(await ss.recordOwnSale({ soldOn: "2026-01-06", variantId: V_TRACKED, itemName: "", quantity: 3, unitPriceKc: 150, paidTo: "begina", leadId: null, customerNote: "soused", note: "" }))
      .toEqual({ ok: true, message: "Prodej zapsán, čeká na potvrzení vedením. Ze skladu odepsáno 1 ks (víc kusů skladem nebylo)." });
    expect(await stock()).toBe(0);
    expect(Boolean((await exec(`SELECT sold_out FROM product_variants WHERE id = '${V_TRACKED}'`)).rows[0].sold_out)).toBe(true);
    const sale = (await ss.getOwnSalesView()).pending.find((s) => s.customer === "soused")!;
    expect(sale.stockDeducted).toBe(1);
    expect(await ss.cancelOwnSale(sale.id)).toEqual({ ok: true, message: "Prodej zrušen. Na sklad vráceno 1 ks." });
    expect(await stock()).toBe(1);
    expect(Boolean((await exec(`SELECT sold_out FROM product_variants WHERE id = '${V_TRACKED}'`)).rows[0].sold_out)).toBe(false);
    expect(await ss.cancelOwnSale(sale.id)).toMatchObject({ ok: false });
  });

  it("vedení zapíše prodej rovnou potvrzený; nehlídané balení a jiná položka sklad nemění; zrušení potvrzeného vrátí kusy", async () => {
    asViner();
    expect(await ss.recordOwnSale({ soldOn: "2026-02-01", variantId: V_FREE, itemName: "", quantity: 1, unitPriceKc: 299, paidTo: "begina", leadId: null, customerNote: "", note: "" }))
      .toEqual({ ok: true, message: "Prodej zapsán a potvrzen." });
    expect(await ss.recordOwnSale({ soldOn: "2026-02-02", variantId: null, itemName: "Dárkový balíček", quantity: 1, unitPriceKc: 500, paidTo: "bistro", leadId: null, customerNote: "", note: "" }))
      .toEqual({ ok: true, message: "Prodej zapsán a potvrzen." });
    expect(await ss.recordOwnSale({ soldOn: "2026-02-03", variantId: V_TRACKED, itemName: "", quantity: 1, unitPriceKc: 199, paidTo: "begina", leadId: null, customerNote: "", note: "" }))
      .toEqual({ ok: true, message: "Prodej zapsán a potvrzen. Ze skladu odepsáno 1 ks." });
    expect(await stock()).toBe(0);
    let v = await jr.getJardaRewardsView();
    expect(v.summary).toMatchObject({ ownSalesKc: 398 + 299 + 500 + 199, ownSalesRewardKc: 139.6 });

    const tracked = (await ss.getOwnSalesView()).confirmed.find((s) => s.soldOn === "2026-02-03")!;
    expect(await ss.cancelOwnSale(tracked.id)).toEqual({ ok: true, message: "Prodej zrušen. Na sklad vráceno 1 ks." });
    expect(await stock()).toBe(1);
    v = await jr.getJardaRewardsView();
    expect(v.summary).toMatchObject({ ownSalesKc: 398 + 299 + 500, ownSalesRewardKc: 119.7 });
    expect(await ss.recordOwnSale({ soldOn: "2099-01-01", variantId: V_FREE, itemName: "", quantity: 1, unitPriceKc: 299, paidTo: "begina", leadId: null, customerNote: "", note: "" }))
      .toEqual({ ok: false, error: "Datum prodeje nemůže být v budoucnu." });
  });
});
