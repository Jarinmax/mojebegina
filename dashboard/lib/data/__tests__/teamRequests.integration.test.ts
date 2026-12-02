// Požadavky týmu pro vedení nad skutečným Postgresem (ovladač Neonu → PGlite):
// Jarda zadá (i přes asistenta), vedení (Viner, Lucie) dostane upozornění a
// vidí vše, Jarda jen své; vyřízení / zamítnutí oznámí žadateli. Smyšlená data.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";

const holder = vi.hoisted(() => ({
  db: null as unknown,
  ctx: null as null | { userId: string; systemRole: string; grantedRoles: string[]; roleSelectionRequired: boolean; name: string | null; email: string },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ get db() { return holder.db; } }));
vi.mock("../authContext", () => ({ getAuthContext: async () => holder.ctx }));
vi.mock("@/lib/appOrigin", () => ({ getAppOrigin: async () => "https://moje.begina.cz" }));
vi.mock("@/lib/auth/server", () => ({ sessionAuth: { getSession: async () => ({ data: null }) } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));

const VINER = "de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c";
const BLAHOUT = "06240ac4-c050-47ea-998c-6c81389edf9f";
const LUCIE = "f9f93f03-92b0-4724-becd-c0a3576b5275";
const asViner = () => (holder.ctx = { userId: VINER, systemRole: "ADMIN", grantedRoles: ["ADMIN"], roleSelectionRequired: false, name: "Jaroslav Viner", email: "v@begina.cz" });
const asJarda = () => (holder.ctx = { userId: BLAHOUT, systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Jaroslav Blahout", email: "b@begina.cz" });
const asLucie = () => (holder.ctx = { userId: LUCIE, systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Lucie Königsbergová", email: "l@begina.cz" });
const asOther = () => (holder.ctx = { userId: "user-other", systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Někdo", email: "n@begina.cz" });

const LEAD = "00000000-0000-4000-8000-000000000501";
const DRIZZLE_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../drizzle");

describe("Požadavky týmu nad DB", { timeout: 120_000 }, () => {
  let tr: typeof import("../teamRequests");
  let exec: (q: string) => Promise<{ rows: Record<string, unknown>[] }>;
  const notices = async () =>
    (await exec(`SELECT user_id, type, title, body, href FROM notifications WHERE type LIKE 'work_task_request%' ORDER BY created_at, user_id`)).rows;

  beforeAll(async () => {
    await import("../../../scripts/eshop-e2e/neon-http-pglite.mjs");
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const schema = await import("@/lib/db/schema");
    const db = drizzle(neon("postgresql://u:p@ep-test.neon.tech/neondb"), { schema });
    holder.db = db;
    exec = async (q: string) => (await db.execute(sql.raw(q))) as unknown as { rows: Record<string, unknown>[] };
    for (const statement of readFileSync(join(DRIZZLE_DIR, "0082_pozadavky.sql"), "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await exec(statement);
    }
    await exec(`INSERT INTO leads (id, contact_name, source, stage, owner_user_id) VALUES ('${LEAD}', 'Kavárna U Testu', 'existing_database', 'contacted', '${BLAHOUT}')`);
    tr = await import("../teamRequests");
  });

  it("kdo nemá přístup k Práci, požadavek nezadá", async () => {
    asOther();
    await expect(tr.submitTeamRequest({ title: "Něco", body: "", leadId: null, via: "app" })).rejects.toThrow();
  });

  it("Jarda zadá přes asistenta → Viner i Lucie dostanou upozornění; vedení vidí, Jarda jen své", async () => {
    asJarda();
    expect(await tr.submitTeamRequest({ title: "x", body: "", leadId: null, via: "assistant" })).toMatchObject({ ok: false });
    const res = await tr.submitTeamRequest({ title: "Potřebuji 10 vzorků zázvorového sirupu", body: "Na čtvrteční ochutnávku.", leadId: LEAD, via: "assistant" });
    expect(res).toMatchObject({ ok: true });
    expect(await notices()).toEqual([
      { user_id: VINER, type: "work_task_request_new", title: "Jaroslav Blahout žádá: Potřebuji 10 vzorků zázvorového sirupu", body: "Na čtvrteční ochutnávku. · Kontakt: Kavárna U Testu", href: "/prace/pozadavky" },
      { user_id: LUCIE, type: "work_task_request_new", title: "Jaroslav Blahout žádá: Potřebuji 10 vzorků zázvorového sirupu", body: "Na čtvrteční ochutnávku. · Kontakt: Kavárna U Testu", href: "/prace/pozadavky" },
    ].sort((a, b) => a.user_id.localeCompare(b.user_id)));

    asLucie();
    expect(await tr.submitTeamRequest({ title: "Objednat etikety", body: "", leadId: null, via: "app" })).toMatchObject({ ok: true });
    asJarda();
    const mine = await tr.listTeamRequests({ status: "open" });
    expect(mine.isHandler).toBe(false);
    expect(mine.requests.map((r) => [r.requesterName, r.title, r.via, r.lead?.name])).toEqual([
      ["Jaroslav Blahout", "Potřebuji 10 vzorků zázvorového sirupu", "assistant", "Kavárna U Testu"],
    ]);
    expect(await tr.countOpenTeamRequests()).toBe(1);
    asViner();
    const all = await tr.listTeamRequests({ status: "open" });
    expect(all.isHandler).toBe(true);
    expect(all.requests.map((r) => r.requesterName).sort()).toEqual(["Jaroslav Blahout", "Lucie Königsbergová"]);
    expect(await tr.countOpenTeamRequests()).toBe(2);
    // Luciin požadavek upozorní jen Vinera (ne ji samotnou)
    expect((await notices()).filter((n) => String(n.title).startsWith("Lucie")).map((n) => n.user_id)).toEqual([VINER]);
  });

  it("vyřídí jen vedení; zamítnutí chce důvod; žadatel dostane upozornění", async () => {
    asJarda();
    const [mine] = (await tr.listTeamRequests({ status: "open" })).requests;
    await expect(tr.resolveTeamRequest({ id: mine.id, status: "done", note: "" })).rejects.toThrow();
    asLucie();
    expect(await tr.resolveTeamRequest({ id: mine.id, status: "declined", note: "" })).toEqual({ ok: false, error: "U zamítnutí napište důvod." });
    expect(await tr.resolveTeamRequest({ id: mine.id, status: "done", note: "Vzorky jsou připravené v bistru." })).toMatchObject({ ok: true });
    expect(await tr.resolveTeamRequest({ id: mine.id, status: "done", note: "" })).toMatchObject({ ok: false });
    expect((await notices()).filter((n) => n.user_id === BLAHOUT)).toEqual([
      {
        user_id: BLAHOUT,
        type: "work_task_request_resolved",
        title: "Požadavek vyřízen: Potřebuji 10 vzorků zázvorového sirupu",
        body: "Lucie Königsbergová: Vzorky jsou připravené v bistru.",
        href: "/prace/pozadavky",
      },
    ]);
    asJarda();
    const [done] = (await tr.listTeamRequests({ status: "all" })).requests;
    expect(done).toMatchObject({ status: "done", resolvedByName: "Lucie Königsbergová", resolutionNote: "Vzorky jsou připravené v bistru." });
    expect(await tr.countOpenTeamRequests()).toBe(0);
  });
});
