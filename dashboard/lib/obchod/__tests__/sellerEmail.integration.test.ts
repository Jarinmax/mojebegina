// E-mail přes asistenta obchodníka nad PGlite: jen jeho leady a vedení,
// odeslat jde jen text, který prošel náhledem; e-mail zákazníkovi se zapíše
// do historie leadu. Odesílání (Resend) je nahrazené záznamem. Smyšlená data.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";

const holder = vi.hoisted(() => ({
  db: null as unknown,
  ctx: null as null | { userId: string; systemRole: string; grantedRoles: string[]; roleSelectionRequired: boolean; name: string | null; email: string },
  sent: [] as Array<{ to: string[]; bcc?: string[]; subject: string; text: string; from: string }>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ get db() { return holder.db; } }));
vi.mock("@/lib/data/authContext", () => ({ getAuthContext: async () => holder.ctx }));
vi.mock("@/lib/auth/server", () => ({ sessionAuth: { getSession: async () => ({ data: null }) } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/eshop/email/config", async (orig) => ({
  ...(await orig<typeof import("@/lib/eshop/email/config")>()),
  emailConfig: () => ({ apiKey: "re_test", from: "Begina <info@begina.cz>", replyTo: null, internalTo: ["info@begina.cz"], invoiceCopyTo: ["info@begina.cz"], testRecipients: null }),
}));
vi.mock("@/lib/eshop/email/resend", () => ({
  resendTransport: () => async (message: { to: string[]; bcc?: string[]; subject: string; text: string; from: string }) => {
    holder.sent.push(message);
    return { ok: true, id: `msg-${holder.sent.length}` };
  },
}));

const VINER = "de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c";
const BLAHOUT = "06240ac4-c050-47ea-998c-6c81389edf9f";
const LUCIE = "f9f93f03-92b0-4724-becd-c0a3576b5275";
const asJarda = () => (holder.ctx = { userId: BLAHOUT, systemRole: "EXECUTIVE", grantedRoles: ["EXECUTIVE"], roleSelectionRequired: false, name: "Jaroslav Blahout", email: "b@begina.cz" });
const L_MINE = "00000000-0000-4000-8000-000000000601";
const L_OTHER = "00000000-0000-4000-8000-000000000602";
const L_NOMAIL = "00000000-0000-4000-8000-000000000603";
const BODY = "Dobrý den,\n\nděkuji za dnešní hovor. Ve čtvrtek dopoledne vám přivezu vzorky polévek na ochutnávku.";

describe("E-mail přes asistenta obchodníka", { timeout: 120_000 }, () => {
  let se: typeof import("../sellerEmail");

  beforeAll(async () => {
    await import("../../../scripts/eshop-e2e/neon-http-pglite.mjs");
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const schema = await import("@/lib/db/schema");
    const db = drizzle(neon("postgresql://u:p@ep-test.neon.tech/neondb"), { schema });
    holder.db = db;
    await db.execute(sql.raw(`INSERT INTO user_roles (user_id, system_role) VALUES ('${BLAHOUT}', 'EXECUTIVE'), ('${VINER}', 'ADMIN'), ('${LUCIE}', 'EXECUTIVE')`));
    await db.execute(sql.raw(`INSERT INTO user_profiles (user_id, name, email) VALUES ('${VINER}', 'Jaroslav Viner', 'jarin@example.cz'), ('${LUCIE}', 'Lucie Königsbergová', 'lucie@example.cz')`));
    await db.execute(sql.raw(`INSERT INTO leads (id, company_name, contact_name, contact_email, source, stage, owner_user_id) VALUES
      ('${L_MINE}', 'Kavárna U Testu', 'Jana Nováková', 'jana@kavarna.example', 'existing_database', 'contacted', '${BLAHOUT}'),
      ('${L_OTHER}', 'Cizí Bistro', NULL, 'bistro@example.cz', 'existing_database', 'contacted', '${VINER}'),
      ('${L_NOMAIL}', 'Bez E-mailu', NULL, NULL, 'existing_database', 'contacted', '${BLAHOUT}')`));
    se = await import("../sellerEmail");
  });
  beforeEach(() => {
    holder.sent = [];
    asJarda();
  });

  it("náhled zákazníkovi: z info@ s Jardovým podpisem a telefonem, bez problémů, s tokenem", async () => {
    const p = await se.prepareSellerEmail({ target: { kind: "lead", leadId: L_MINE }, subject: "Vzorky Begina ve čtvrtek", body: BODY });
    expect(p).toMatchObject({ ok: true, to: "jana@kavarna.example", canSend: true, check: { problems: [], warnings: [] } });
    if (!p.ok) throw new Error();
    expect(p.text).toBe(`${BODY.replace(/^Dobrý den,/, "Dobrý den, paní Nováková,")}\n\nS přátelským pozdravem\nJaroslav Blahout\ntel. +420 724 223 594\nBegina · begina.cz · info@begina.cz`);
    expect(p.previewToken).toMatch(/^[0-9a-f]{32}$/);
    expect(p.reviewChecklist.length).toBeGreaterThan(3);
  });

  it("cizí lead, lead bez e-mailu a nedokončený text neprojdou", async () => {
    expect(await se.prepareSellerEmail({ target: { kind: "lead", leadId: L_OTHER }, subject: "Nabídka", body: BODY })).toMatchObject({ ok: false, error: expect.stringMatching(/nepatří tobě/) });
    expect(await se.prepareSellerEmail({ target: { kind: "lead", leadId: L_NOMAIL }, subject: "Nabídka", body: BODY })).toMatchObject({ ok: false, error: expect.stringMatching(/nemá v MojeBegina e-mail/) });
    const bad = await se.prepareSellerEmail({ target: { kind: "lead", leadId: L_MINE }, subject: "Nabídka", body: "Dobrý den paní [jméno], posílám nabídku." });
    expect(bad).toMatchObject({ ok: true, canSend: false, previewToken: null });
  });

  it("odešle jen přesně potvrzený text; e-mail zákazníkovi je v historii leadu", async () => {
    const draft = { target: { kind: "lead" as const, leadId: L_MINE }, subject: "Vzorky Begina ve čtvrtek", body: BODY };
    const p = await se.prepareSellerEmail(draft);
    if (!p.ok || !p.previewToken) throw new Error("náhled");
    expect(await se.sendSellerEmail({ ...draft, body: `${BODY} A přidám slevu.`, previewToken: p.previewToken, key: "k-1-abcdef" })).toMatchObject({ ok: false, error: expect.stringMatching(/liší/) });
    expect(holder.sent).toEqual([]);
    expect(await se.sendSellerEmail({ ...draft, previewToken: p.previewToken, key: "k-2-abcdef" })).toMatchObject({ ok: true, to: "jana@kavarna.example" });
    expect(holder.sent).toHaveLength(1);
    expect(holder.sent[0]).toMatchObject({ from: "Begina <info@begina.cz>", to: ["jana@kavarna.example"], bcc: ["info@begina.cz"], subject: "Vzorky Begina ve čtvrtek" });
    expect(holder.sent[0].text).toContain("Dobrý den, paní Nováková,");
    expect(holder.sent[0].text).toContain("\n\n\nS přátelským pozdravem\nJaroslav Blahout");
    const { rows } = (await (holder.db as { execute: (q: unknown) => Promise<{ rows: Array<{ kind: string; body: string; author_user_id: string }> }> }).execute(
      sql.raw(`SELECT kind, body, author_user_id FROM lead_activity WHERE lead_id = '${L_MINE}'`)
    ));
    expect(rows).toEqual([{ kind: "email_sent", body: p.text, author_user_id: BLAHOUT }]);
  });

  it("vedení: Jarin a Lucie podle profilu, info@ přímo; smí tykat", async () => {
    const draft = { target: { kind: "team" as const, who: "jarin" as const }, subject: "Vzorky na čtvrtek", body: "Jarine, potřeboval bych na čtvrtek 10 vzorků zázvorového sirupu." };
    const p = await se.prepareSellerEmail(draft);
    if (!p.ok || !p.previewToken) throw new Error("náhled");
    expect(p).toMatchObject({ to: "jarin@example.cz", check: { problems: [], warnings: [] } });
    expect(await se.sendSellerEmail({ ...draft, previewToken: p.previewToken, key: "k-3-abcdef" })).toMatchObject({ ok: true, to: "jarin@example.cz" });
    expect(holder.sent[0]).toMatchObject({ to: ["jarin@example.cz"], bcc: ["info@begina.cz"] });
    const info = await se.prepareSellerEmail({ target: { kind: "team", who: "info" }, subject: "Letáky", body: "Potřeboval bych nové letáky do kaváren, asi 50 kusů." });
    expect(info).toMatchObject({ ok: true, to: "info@begina.cz" });
  });
});
