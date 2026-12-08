import "server-only";

// Přihlášení zákazníků na begina.cz (Lucie 8. 12. 2026) – DB, cookie, e-mail.
// Nezávislé na přihlášení týmu do MojeBegina. Účet = e-mail: objednávky se
// párují podle orders.contact_email.
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { emailConfig, resolveRecipients } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { currentPartnerPercent } from "@/lib/eshop/couponsServer";
import { evaluatePartnerMonth, tierFor } from "@/lib/eshop/partnerMonthly";
import { loadPartnerMonthRows, pragueYearMonth } from "@/lib/eshop/partnerMonthlyServer";
import { partnerTiers } from "@/mock/partnerProgram";
import { pickRemembered, type RememberedDetails } from "@/lib/eshop/rememberedDetails";
import {
  ACCOUNT_COOKIE,
  CODE_MAX_ATTEMPTS,
  CODE_MINUTES,
  CODES_PER_HOUR,
  SESSION_DAYS,
  codeHash,
  loginCodeEmail,
  newLoginCode,
  newSessionToken,
  parseAddress,
  sha256,
} from "./shared";

type Row = Record<string, unknown>;
function rowsOf<T = Row>(result: unknown): T[] {
  const r = result as { rows?: T[] };
  return (r.rows ?? (result as T[])) as T[];
}

function isMissingSchema(error: unknown): boolean {
  for (let e = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (code === "42P01" || code === "42703") return true;
  }
  return false;
}

// ---------------------------------------------------------------- kód e-mailem

export type RequestCodeResult = { ok: true } | { ok: false; error: string };

export async function requestLoginCode(email: string, now = new Date()): Promise<RequestCodeResult> {
  const config = emailConfig();
  if (!config) return { ok: false, error: "Přihlášení je teď nedostupné. Zkuste to prosím později." };
  const recent = rowsOf<{ n: string }>(
    await db.execute(sql`SELECT count(*)::text AS n FROM eshop_login_codes WHERE email = ${email} AND created_at > ${new Date(now.getTime() - 3_600_000)}`)
  )[0];
  if (Number(recent?.n ?? 0) >= CODES_PER_HOUR) {
    return { ok: false, error: "Kódů už odešlo hodně. Zkuste to prosím za hodinu, nebo nám napište na info@begina.cz." };
  }
  const code = newLoginCode();
  const id = crypto.randomUUID();
  await db.execute(sql`INSERT INTO eshop_login_codes (id, email, code_hash, expires_at)
    VALUES (${id}, ${email}, ${codeHash(email, code)}, ${new Date(now.getTime() + CODE_MINUTES * 60_000)})`);
  const mail = loginCodeEmail(code);
  const { to } = resolveRecipients([email], config);
  // Bez skryté kopie na info@ – přihlašovací kódy jsou soukromé a info@ by zahltily.
  const result = await resendTransport(config.apiKey)({ from: config.from, to, replyTo: config.replyTo, ...mail }, `eshop-login-${id}`);
  if (!result.ok) {
    console.error("Přihlášení: kód se nepodařilo odeslat", result.error.slice(0, 200));
    return { ok: false, error: "E-mail s kódem se nepodařilo odeslat. Zkuste to prosím znovu." };
  }
  return { ok: true };
}

export type VerifyCodeResult = { ok: true } | { ok: false; error: string };

export async function verifyLoginCode(email: string, code: string, now = new Date()): Promise<VerifyCodeResult> {
  const row = rowsOf<{ id: string; code_hash: string; attempts: number }>(
    await db.execute(sql`SELECT id, code_hash, attempts FROM eshop_login_codes
      WHERE email = ${email} AND used_at IS NULL AND expires_at > ${now}
      ORDER BY created_at DESC LIMIT 1`)
  )[0];
  if (!row) return { ok: false, error: "Kód vypršel nebo už byl použitý. Pošlete si prosím nový." };
  if (row.attempts >= CODE_MAX_ATTEMPTS) return { ok: false, error: "Příliš mnoho pokusů. Pošlete si prosím nový kód." };
  if (row.code_hash !== codeHash(email, code)) {
    await db.execute(sql`UPDATE eshop_login_codes SET attempts = attempts + 1 WHERE id = ${row.id}`);
    return { ok: false, error: "Kód nesedí. Zkontrolujte ho prosím v e-mailu." };
  }
  await db.execute(sql`UPDATE eshop_login_codes SET used_at = ${now} WHERE id = ${row.id}`);
  const token = newSessionToken();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await db.execute(sql`INSERT INTO eshop_customer_sessions (token_hash, email, expires_at) VALUES (${sha256(token)}, ${email}, ${expires})`);
  await setSessionCookie(token, expires);
  return { ok: true };
}

async function setSessionCookie(token: string, expires: Date) {
  (await cookies()).set(ACCOUNT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

// ---------------------------------------------------------------- přihlášení

/** Rychlá kontrola pro záhlaví – jen jestli cookie existuje (bez DB). */
export async function hasAccountCookie(): Promise<boolean> {
  try {
    return Boolean((await cookies()).get(ACCOUNT_COOKIE)?.value);
  } catch {
    return false;
  }
}

/** E-mail přihlášeného zákazníka, nebo null. Přihlášení se s návštěvou prodlouží. */
export async function getAccountEmail(now = new Date()): Promise<string | null> {
  let token: string | undefined;
  try {
    token = (await cookies()).get(ACCOUNT_COOKIE)?.value;
  } catch {
    return null;
  }
  if (!token) return null;
  try {
    const row = rowsOf<{ email: string; last_seen_at: Date | string }>(
      await db.execute(sql`SELECT email, last_seen_at FROM eshop_customer_sessions WHERE token_hash = ${sha256(token)} AND expires_at > ${now}`)
    )[0];
    if (!row) return null;
    // jednou denně posunout konec přihlášení o rok dopředu
    if (now.getTime() - new Date(row.last_seen_at).getTime() > 86_400_000) {
      const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
      await db.execute(sql`UPDATE eshop_customer_sessions SET last_seen_at = ${now}, expires_at = ${expires} WHERE token_hash = ${sha256(token)}`);
      await setSessionCookie(token, expires).catch(() => undefined);
    }
    return row.email;
  } catch (error) {
    if (isMissingSchema(error)) return null;
    throw error;
  }
}

export async function logoutAccount(): Promise<void> {
  const store = await cookies();
  const token = store.get(ACCOUNT_COOKIE)?.value;
  if (token) await db.execute(sql`DELETE FROM eshop_customer_sessions WHERE token_hash = ${sha256(token)}`).catch(() => undefined);
  store.delete(ACCOUNT_COOKIE);
}

// ---------------------------------------------------------------- Můj účet

export type AccountOrder = {
  id: string;
  orderNumber: number | null;
  orderedAt: string;
  totalKc: number;
  paymentStatus: string;
  fulfillmentStatus: string;
  channel: string;
  hasInvoice: boolean;
  items: { name: string; quantity: number; unitPriceKc: number; sku: string | null }[];
};

export async function loadAccountOrders(email: string): Promise<AccountOrder[]> {
  const orders = rowsOf<{
    id: string; order_number: number | null; ordered_at: Date | string; total_kc: number;
    payment_status: string; fulfillment_status: string; channel: string; has_invoice: boolean;
  }>(
    await db.execute(sql`SELECT o.id, o.order_number, COALESCE(o.ordered_at, o.created_at) AS ordered_at, o.total_kc,
        o.payment_status, o.fulfillment_status, o.channel,
        EXISTS (SELECT 1 FROM own_invoice_documents d WHERE d.order_id = o.id AND d.cancelled_at IS NULL) AS has_invoice
      FROM orders o WHERE lower(o.contact_email) = ${email}
      ORDER BY COALESCE(o.ordered_at, o.created_at) DESC LIMIT 50`)
  );
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const items = rowsOf<{ order_id: string; name: string; quantity: number; unit_price_kc: number; sku_snapshot: string | null }>(
    await db.execute(sql`SELECT order_id, name, quantity, unit_price_kc, sku_snapshot FROM order_items
      WHERE order_id IN (${sql.join(ids.map((id) => sql`${id}`), sql`, `)}) ORDER BY id`)
  );
  return orders.map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    orderedAt: new Date(o.ordered_at).toISOString(),
    totalKc: Number(o.total_kc),
    paymentStatus: o.payment_status,
    fulfillmentStatus: o.fulfillment_status,
    channel: o.channel,
    hasInvoice: Boolean(o.has_invoice),
    items: items
      .filter((i) => i.order_id === o.id)
      .map((i) => ({ name: i.name, quantity: Number(i.quantity), unitPriceKc: Number(i.unit_price_kc), sku: i.sku_snapshot })),
  }));
}

/** Patří objednávka přihlášenému zákazníkovi? (faktura PDF) */
export async function orderBelongsTo(orderId: string, email: string): Promise<boolean> {
  const row = rowsOf(await db.execute(sql`SELECT 1 FROM orders WHERE id = ${orderId} AND lower(contact_email) = ${email}`))[0];
  return Boolean(row);
}

export type AccountPartner = {
  percent: number;
  monthGoodsKc: number;
  next: { percent: number; missingKc: number } | null;
  individual: boolean;
};

export async function loadAccountPartner(email: string, now = new Date()): Promise<AccountPartner> {
  const percent = await currentPartnerPercent(db, email, now).catch(() => 0);
  const ym = pragueYearMonth(now);
  const rows = await loadPartnerMonthRows(db, { year: ym.year, month: ym.month }).catch(() => []);
  const client = evaluatePartnerMonth(rows).find((c) => c.emails.map((e) => e.toLowerCase()).includes(email));
  const monthGoodsKc = client?.goodsKc ?? 0;
  const tier = tierFor(monthGoodsKc);
  const nextTier = partnerTiers.find((t) => t.minAmount > monthGoodsKc && t.discountPercent !== null && t.discountPercent > (tier.percent ?? 0));
  return {
    percent,
    monthGoodsKc,
    next: nextTier ? { percent: nextTier.discountPercent ?? 0, missingKc: Math.max(0, nextTier.minAmount - monthGoodsKc) } : null,
    individual: tier.percent === null,
  };
}

/** Uložené údaje; jinak z poslední objednávky. */
export async function loadAccountDetails(email: string): Promise<RememberedDetails> {
  try {
    const saved = rowsOf<{ details: RememberedDetails }>(await db.execute(sql`SELECT details FROM eshop_customer_profiles WHERE email = ${email}`))[0];
    if (saved && Object.keys(saved.details ?? {}).length > 0) return { ...pickRemembered(saved.details as Record<string, unknown>), email };
  } catch (error) {
    if (!isMissingSchema(error)) throw error;
  }
  const o = rowsOf<Row>(
    await db.execute(sql`SELECT contact_name, contact_phone, billing_name, billing_company, billing_ico, billing_dic,
        billing_street, billing_city, billing_zip, billing_country, delivery_same_as_billing,
        recipient_name, recipient_company, recipient_phone, recipient_address
      FROM orders WHERE lower(contact_email) = ${email} AND billing_street IS NOT NULL
      ORDER BY COALESCE(ordered_at, created_at) DESC LIMIT 1`)
  )[0];
  if (!o) return { email };
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const addr = parseAddress(str(o.recipient_address));
  const ico = str(o.billing_ico);
  return pickRemembered({
    name: str(o.contact_name) || str(o.billing_name),
    email,
    phone: str(o.contact_phone),
    companyPurchase: ico !== "",
    billingCompany: str(o.billing_company),
    billingIco: ico,
    billingDic: str(o.billing_dic),
    billingStreet: str(o.billing_street),
    billingCity: str(o.billing_city),
    billingZip: str(o.billing_zip),
    billingCountry: str(o.billing_country) || "Česká republika",
    deliverySameAsBilling: o.delivery_same_as_billing !== false,
    recipientName: str(o.recipient_name),
    recipientCompany: str(o.recipient_company),
    recipientPhone: str(o.recipient_phone),
    street: str(addr.street),
    city: str(addr.city),
    zip: str(addr.zip),
  });
}

export async function saveAccountDetails(email: string, details: RememberedDetails): Promise<void> {
  const clean = { ...pickRemembered(details as Record<string, unknown>), email };
  await db.execute(sql`INSERT INTO eshop_customer_profiles (email, details, updated_at) VALUES (${email}, ${JSON.stringify(clean)}::jsonb, now())
    ON CONFLICT (email) DO UPDATE SET details = EXCLUDED.details, updated_at = now()`);
}

// ---------------------------------------------------------------------------
// Faktury zákazníka – i starší z iDokladu (Lucie 8. 12. 2026: Průcha, Bejkovská…).
// Párování: e-mail přihlášeného, nebo IČO z JEHO objednávek. IČO z „Moje údaje“
// se nepoužívá – ten si může kdokoli přepsat a viděl by cizí faktury.

export type AccountInvoice = { source: "a" | "m"; id: string; number: string; issueDate: string; totalKc: number; paid: boolean; hasPdf: boolean };

async function verifiedIcos(email: string): Promise<string[]> {
  const rows = rowsOf<{ ico: string }>(
    await db.execute(sql`SELECT DISTINCT regexp_replace(billing_ico, '\\s', '', 'g') AS ico FROM orders
      WHERE lower(contact_email) = ${email} AND billing_ico IS NOT NULL AND billing_ico <> ''`)
  );
  return rows.map((r) => r.ico).filter((ico) => /^\d{6,10}$/.test(ico));
}

function icoList(icos: string[]) {
  return icos.length ? sql.join(icos.map((i) => sql`${i}`), sql`, `) : sql`NULL`;
}

export async function loadAccountInvoices(email: string): Promise<AccountInvoice[]> {
  const icos = await verifiedIcos(email);
  const archive = rowsOf<{ id: string; number: string; issue_date: string; total_kc: number; paid: boolean; has_pdf: boolean }>(
    await db.execute(sql`SELECT id, number, issue_date::text AS issue_date, total_kc, (paid_date IS NOT NULL) AS paid, (pdf_base64 IS NOT NULL) AS has_pdf
      FROM idoklad_archive
      WHERE doc_kind = 'invoice' AND (lower(partner_email) = ${email} OR partner_ico IN (${icoList(icos)}))`)
  );
  const own = rowsOf<{ id: string; number: string; issue_date: string; total_kc: number; paid: boolean; has_pdf: boolean }>(
    await db.execute(sql`SELECT d.id, d.number, d.issue_date::text AS issue_date, d.total_kc, (d.paid_on IS NOT NULL) AS paid, (d.pdf_base64 IS NOT NULL) AS has_pdf
      FROM own_invoice_documents d
      WHERE d.kind = 'invoice' AND d.cancelled_at IS NULL
        AND (d.customer_ico IN (${icoList(icos)})
          OR d.order_id IN (SELECT o.id FROM orders o WHERE lower(o.contact_email) = ${email}))`)
  );
  const list: AccountInvoice[] = [
    ...own.map((r) => ({ source: "m" as const, id: r.id, number: r.number, issueDate: r.issue_date, totalKc: Number(r.total_kc), paid: Boolean(r.paid), hasPdf: Boolean(r.has_pdf) })),
    ...archive.map((r) => ({ source: "a" as const, id: r.id, number: r.number, issueDate: r.issue_date, totalKc: Number(r.total_kc), paid: Boolean(r.paid), hasPdf: Boolean(r.has_pdf) })),
  ];
  return list.sort((a, b) => (a.issueDate < b.issueDate ? 1 : a.issueDate > b.issueDate ? -1 : b.number.localeCompare(a.number)));
}

/** PDF faktury, jen když patří přihlášenému (stejné párování jako seznam). */
export async function loadAccountInvoicePdf(email: string, source: "a" | "m", id: string): Promise<{ base64: string; filename: string } | null> {
  const icos = await verifiedIcos(email);
  if (source === "a") {
    const row = rowsOf<{ pdf_base64: string | null; pdf_filename: string | null; number: string }>(
      await db.execute(sql`SELECT pdf_base64, pdf_filename, number FROM idoklad_archive
        WHERE id = ${id} AND doc_kind = 'invoice' AND (lower(partner_email) = ${email} OR partner_ico IN (${icoList(icos)}))`)
    )[0];
    return row?.pdf_base64 ? { base64: row.pdf_base64, filename: row.pdf_filename || `faktura-${row.number}.pdf` } : null;
  }
  const row = rowsOf<{ pdf_base64: string | null; number: string }>(
    await db.execute(sql`SELECT d.pdf_base64, d.number FROM own_invoice_documents d
      WHERE d.id = ${id} AND d.kind = 'invoice' AND d.cancelled_at IS NULL
        AND (d.customer_ico IN (${icoList(icos)})
          OR d.order_id IN (SELECT o.id FROM orders o WHERE lower(o.contact_email) = ${email}))`)
  )[0];
  return row?.pdf_base64 ? { base64: row.pdf_base64, filename: `faktura-${row.number}.pdf` } : null;
}
