// Doporučení kavárny kavárně – serverová část (Lucie + Jarin 8. 12. 2026). Pravidla: referral.ts.
// Použití kódů se počítá z uložených objednávek (order_activity „created“ → metadata.coupons),
// takže se nic nemusí zapisovat při objednávce. Vlastní tabulky (migrace 0100):
// eshop_referral_codes (kód zákazníka) a eshop_referral_notices (e-mail o odměně odešel).
import { sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import type * as schema from "@/lib/db/schema";
import type { Coupon } from "./coupons";
import {
  availableRewards,
  isReferralCode,
  newReferralCode,
  REFERRAL_GIFT_CATEGORY,
  REFERRAL_MIN_GOODS_KC,
  REWARD_CODE,
} from "./referral";
import { isCustomerMailTime } from "./invoicePaidThanks";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients, type EmailConfig } from "./email/config";
import { resendTransport, type EmailTransport } from "./email/resend";
import { customerReferralRewardEmail } from "./email/templates";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = NeonHttpDatabase<typeof schema> | { execute: (q: any) => Promise<any> };
type Env = Record<string, string | undefined>;

function rowsOf<T>(result: unknown): T[] {
  const r = result as { rows?: T[] } | T[];
  return Array.isArray(r) ? r : (r.rows ?? []);
}

function isMissingTable(error: unknown): boolean {
  return /relation .* does not exist|42P01/.test(String((error as { message?: string })?.message ?? error));
}

const norm = (email: string) => email.trim().toLowerCase();

/** Doporučení se počítají od nasazení (starší objednávky kód mít nemohly). */
export const REFERRAL_FROM = "2026-12-08";

/** Kód zákazníka; když ještě není, založí ho. null = tabulka ještě není (migrace 0100). */
export async function getOrCreateReferralCode(db: AnyDb, email: string): Promise<string | null> {
  const key = norm(email);
  try {
    const existing = rowsOf<{ code: string }>(await db.execute(sql`SELECT code FROM eshop_referral_codes WHERE email = ${key}`))[0];
    if (existing) return existing.code;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = newReferralCode();
      const inserted = rowsOf<{ code: string }>(
        await db.execute(sql`INSERT INTO eshop_referral_codes (code, email) VALUES (${code}, ${key})
          ON CONFLICT DO NOTHING RETURNING code`)
      )[0];
      if (inserted) return inserted.code;
      // souběh: kód mezitím vznikl pro stejný e-mail
      const again = rowsOf<{ code: string }>(await db.execute(sql`SELECT code FROM eshop_referral_codes WHERE email = ${key}`))[0];
      if (again) return again.code;
    }
    return null;
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

async function referralOwner(db: AnyDb, code: string): Promise<string | null | undefined> {
  try {
    const row = rowsOf<{ email: string }>(await db.execute(sql`SELECT email FROM eshop_referral_codes WHERE code = ${code}`))[0];
    return row?.email ?? null;
  } catch (error) {
    if (isMissingTable(error)) return undefined;
    throw error;
  }
}

/**
 * Už u nás někdy nakoupil? E-shop (nezrušené objednávky), faktury z iDokladu
 * i vlastní faktury MojeBegina – podle e-mailu, telefonu nebo IČO.
 */
export async function isExistingCustomer(db: AnyDb, who: { email: string | null; phone?: string | null; ico?: string | null }): Promise<boolean> {
  const email = who.email ? norm(who.email) : null;
  const phoneDigits = (who.phone ?? "").replace(/[^0-9]/g, "");
  const phone = phoneDigits.length >= 9 ? phoneDigits.slice(-9) : null;
  const icoRaw = (who.ico ?? "").replace(/\s/g, "");
  const ico = /^\d{8}$/.test(icoRaw) ? icoRaw : null;
  if (!email && !phone && !ico) return false;
  const rows = rowsOf(
    await db.execute(sql`
      SELECT 1 FROM orders o
      WHERE o.fulfillment_status <> 'cancelled'
        AND NOT (coalesce(o.payment_method_code, '') = 'karta' AND o.payment_status <> 'paid')
        AND (
          (${email}::text IS NOT NULL AND lower(trim(o.contact_email)) = ${email}::text)
          OR (${phone}::text IS NOT NULL AND right(regexp_replace(coalesce(o.contact_phone, ''), '[^0-9]', '', 'g'), 9) = ${phone}::text)
          OR (${ico}::text IS NOT NULL AND o.billing_ico = ${ico}::text)
        )
      UNION ALL
      SELECT 1 FROM idoklad_archive a
      WHERE (${email}::text IS NOT NULL AND lower(a.partner_email) = ${email}::text)
         OR (${ico}::text IS NOT NULL AND a.partner_ico = ${ico}::text)
      UNION ALL
      SELECT 1 FROM own_invoice_documents d
      WHERE d.cancelled_at IS NULL AND ${ico}::text IS NOT NULL AND d.customer_ico = ${ico}::text
      LIMIT 1`)
  );
  return rows.length > 0;
}

/** Jedna polévka (3 l) z košíku zdarma – 100 % na nejdražší kus z kategorie polévek. */
function giftCoupon(code: string, minimumAmountKc: number | null): Coupon {
  return {
    code,
    discountType: "percent",
    amount: 100,
    freeShipping: false,
    expiresAt: null,
    minimumAmountKc,
    maximumAmountKc: null,
    individualUse: false,
    productSlugs: [],
    excludedProductSlugs: [],
    categorySlugs: [REFERRAL_GIFT_CATEGORY],
    excludedCategorySlugs: [],
    emailRestrictions: [],
    usageLimit: null,
    usageLimitPerUser: null,
    limitUsageToXItems: 1,
  };
}

/**
 * Doporučovací kód jako kupon (polévka 3 l zdarma, zboží od 1 500 Kč). undefined = to není
 * doporučovací kód. Kód, který tento zákazník použít nemůže, vrátí s důvodem
 * (blockedReason) – nesmí propadnout do ověření „kuponu ze starého e-shopu“.
 */
export async function loadReferralCoupon(
  db: AnyDb,
  code: string,
  who: { email: string | null; phone?: string | null; ico?: string | null }
): Promise<Coupon | undefined> {
  if (!isReferralCode(code)) return undefined;
  const owner = await referralOwner(db, code);
  if (owner === undefined) return undefined;
  if (owner === null) return { ...giftCoupon(code, null), blockedReason: `Kód ${code.toUpperCase()} neznáme. Zkontrolujte ho prosím.` };
  const coupon = giftCoupon(code, REFERRAL_MIN_GOODS_KC);
  if (who.email && norm(who.email) === owner) {
    return { ...coupon, blockedReason: "Vlastní doporučovací kód použít nejde – pošlete ho kolegům z jiné kavárny." };
  }
  const existing = await isExistingCustomer(db, who).catch(() => false);
  if (existing) {
    return { ...coupon, blockedReason: "Kód z doporučení platí jen pro první objednávku nového zákazníka. U nás už jste nakupovali – děkujeme!" };
  }
  return coupon;
}

export type ReferralStats = {
  code: string | null;
  /** přivedené kavárny, které už zaplatily první objednávku */
  earned: number;
  /** přivedené kavárny, které objednaly, ale ještě nezaplatily */
  pending: number;
  /** už uplatněné polévky zdarma (objednávky s odměnou) */
  used: number;
  /** polévky zdarma k dispozici */
  available: number;
};

/** Přehled pro „Můj účet“ a pro kupon „odmena“. */
export async function loadReferralStats(db: AnyDb, email: string, opts: { create?: boolean } = {}): Promise<ReferralStats> {
  const key = norm(email);
  const code = opts.create ? await getOrCreateReferralCode(db, key) : await existingCode(db, key);
  if (!code) return { code, earned: 0, pending: 0, used: 0, available: 0 };
  const counts = rowsOf<{ earned: string | number; pending: string | number }>(
    await db.execute(sql`
      SELECT count(*) FILTER (WHERE o.payment_status = 'paid') AS earned,
             count(*) FILTER (WHERE o.payment_status <> 'paid') AS pending
      FROM orders o JOIN order_activity a ON a.order_id = o.id AND a.kind = 'created'
      WHERE o.fulfillment_status <> 'cancelled'
        AND lower(trim(o.contact_email)) <> ${key}
        AND a.metadata->'coupons' @> ${JSON.stringify([{ code }])}::jsonb`)
  )[0];
  const used = rowsOf<{ used: string | number | null }>(
    await db.execute(sql`
      SELECT count(*) AS used
      FROM orders o JOIN order_activity a ON a.order_id = o.id AND a.kind = 'created',
           jsonb_array_elements(coalesce(a.metadata->'coupons', '[]'::jsonb)) c
      WHERE o.fulfillment_status <> 'cancelled'
        AND lower(trim(o.contact_email)) = ${key}
        AND c->>'code' = ${REWARD_CODE}
        AND coalesce((c->>'discountKc')::numeric, 0) > 0`)
  )[0];
  const earned = Number(counts?.earned ?? 0);
  const usedCount = Number(used?.used ?? 0);
  return { code, earned, pending: Number(counts?.pending ?? 0), used: usedCount, available: availableRewards(earned, usedCount) };
}

async function existingCode(db: AnyDb, key: string): Promise<string | null> {
  try {
    return rowsOf<{ code: string }>(await db.execute(sql`SELECT code FROM eshop_referral_codes WHERE email = ${key}`))[0]?.code ?? null;
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

/** Odměna doporučujícího jako kupon „odmena“ – jedna polévka zdarma na objednávku (null = nic k dispozici). */
export async function loadRewardCoupon(db: AnyDb, email: string | null): Promise<Coupon | null> {
  if (!email) return null;
  const stats = await loadReferralStats(db, email).catch(() => null);
  if (!stats || stats.available <= 0) return null;
  return giftCoupon(REWARD_CODE, null);
}

export type ReferralNoticeResult = { sent: string[]; skipped: string | null };

/**
 * E-mail doporučujícímu: „přivedená kavárna zaplatila, máte polévku zdarma“.
 * Jen v pracovní dny 9–18 (pravidlo Lucie), z info@ se skrytou kopií na info@,
 * každá objednávka nejvýš jednou (eshop_referral_notices). Volá cron Fio plateb.
 */
export async function sendReferralRewardNotices(
  db: AnyDb,
  now: Date,
  opts: { env?: Env; baseUrl: string; mailer?: { config: EmailConfig; transport: EmailTransport } | null }
): Promise<ReferralNoticeResult> {
  if (!isCustomerMailTime(now)) return { sent: [], skipped: "mimo pracovní dobu" };
  const env = opts.env ?? process.env;
  const config = opts.mailer?.config ?? emailConfig(env);
  if (!config) return { sent: [], skipped: "e-maily vypnuté" };
  const transport = opts.mailer?.transport ?? resendTransport(config.apiKey);

  let rows: Array<{ order_id: string; order_number: number | null; referrer: string; new_customer: string | null }>;
  try {
    rows = rowsOf(
      await db.execute(sql`
        SELECT o.id AS order_id, o.order_number, r.email AS referrer,
               coalesce(nullif(o.billing_company, ''), nullif(o.recipient_company, ''), o.contact_name) AS new_customer
        FROM orders o
        JOIN order_activity a ON a.order_id = o.id AND a.kind = 'created'
        CROSS JOIN LATERAL jsonb_array_elements(coalesce(a.metadata->'coupons', '[]'::jsonb)) c
        JOIN eshop_referral_codes r ON r.code = c->>'code'
        WHERE o.payment_status = 'paid' AND o.fulfillment_status <> 'cancelled'
          AND o.created_at >= ${REFERRAL_FROM}::date
          AND lower(trim(o.contact_email)) <> r.email
          AND NOT EXISTS (SELECT 1 FROM eshop_referral_notices n WHERE n.order_id = o.id)
        ORDER BY o.created_at
        LIMIT 20`)
    );
  } catch (error) {
    if (isMissingTable(error)) return { sent: [], skipped: "chybí tabulky doporučení (migrace 0100)" };
    throw error;
  }

  const sent: string[] = [];
  const { from, replyTo } = invoiceEmailSender(config);
  for (const r of rows) {
    // Zapsat dřív než odeslat: dva souběžné běhy cronu nesmí poslat dvakrát.
    const claimed = rowsOf(
      await db.execute(sql`INSERT INTO eshop_referral_notices (order_id, referrer_email) VALUES (${r.order_id}, ${r.referrer})
        ON CONFLICT DO NOTHING RETURNING order_id`)
    );
    if (claimed.length === 0) continue;
    const stats = await loadReferralStats(db, r.referrer).catch(() => null);
    const name = rowsOf<{ name: string | null }>(
      await db.execute(sql`SELECT contact_name AS name FROM orders WHERE lower(trim(contact_email)) = ${r.referrer} ORDER BY created_at DESC LIMIT 1`)
    )[0]?.name ?? null;
    const recipients = resolveRecipients([r.referrer], config);
    const mail = customerReferralRewardEmail(
      { customerName: name, newCustomer: r.new_customer, available: stats?.available ?? 1 },
      { baseUrl: opts.baseUrl, withheld: recipients.withheld, test: config.testRecipients !== null }
    );
    const res = await transport(
      { from, to: recipients.to, bcc: invoiceCopyRecipients(config, recipients.to), replyTo, subject: mail.subject, text: mail.text, html: mail.html },
      `doporuceni-odmena-${r.order_id}`
    );
    if (res.ok) {
      sent.push(String(r.order_number ?? r.order_id));
    } else {
      await db.execute(sql`DELETE FROM eshop_referral_notices WHERE order_id = ${r.order_id}`);
      console.error("E-mail o odměně za doporučení se nepodařilo odeslat", r.order_id, res.error.slice(0, 200));
    }
  }
  return { sent, skipped: null };
}
