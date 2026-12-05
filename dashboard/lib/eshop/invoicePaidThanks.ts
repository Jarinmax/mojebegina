// Poděkování zákazníkovi za zaplacenou fakturu (Lucie 5. 12. 2026, případ Kašpárek
// 20260222): když přijde platba k vlastní faktuře, která už zákazníkovi odešla,
// zákazník dostane krátký e-mail „Děkujeme, platbu jsme přijali“.
// Pravidla Lucie: zákaznické e-maily jen v pracovní dny 9–18 (Praha, bez svátků),
// z info@begina.cz se skrytou kopií na info@, s telefonem v podpisu.
// Každá faktura nejvýš jednou (thanks_sent_at, migrace 0087). Platby před
// 6. 12. 2026 se nedohánějí (Kašpárek 20260222 dostane poděkování v e-mailu s novou fakturou). Když sloupec ještě není, nedělá nic.
import { sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import type * as schema from "@/lib/db/schema";
import { czHolidays } from "@/lib/czWorkdays";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients, type EmailConfig } from "./email/config";
import { resendTransport, type EmailTransport } from "./email/resend";
import { customerInvoicePaidThanksEmail } from "./email/templates";

type Db = NeonHttpDatabase<typeof schema>;
type Env = Record<string, string | undefined>;

/** Od kdy se poděkování posílá (dřívější platby se nedohánějí). */
export const THANKS_FROM_DATE = "2026-12-06";

/** Pracovní den 9:00–17:59 v Praze (bez víkendů a českých svátků). */
export function isCustomerMailTime(now: Date): boolean {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  if (parts.weekday === "Sat" || parts.weekday === "Sun") return false;
  if (czHolidays(Number(parts.year)).has(`${parts.month}-${parts.day}`)) return false;
  const hour = Number(parts.hour);
  return hour >= 9 && hour < 18;
}

export type ThanksResult = { sent: string[]; skipped: string | null };

export async function sendInvoicePaidThanks(
  db: Db,
  now: Date,
  opts: { env?: Env; baseUrl: string; mailer?: { config: EmailConfig; transport: EmailTransport } | null }
): Promise<ThanksResult> {
  if (!isCustomerMailTime(now)) return { sent: [], skipped: "mimo pracovní dobu" };
  const env = opts.env ?? process.env;
  const config = opts.mailer?.config ?? emailConfig(env);
  if (!config) return { sent: [], skipped: "e-maily vypnuté" };
  const transport = opts.mailer?.transport ?? resendTransport(config.apiKey);

  const col = await db.execute(sql`
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'own_invoice_documents' AND column_name = 'thanks_sent_at'`);
  if (col.rows.length === 0) return { sent: [], skipped: "chybí sloupec thanks_sent_at" };

  const rows = (
    await db.execute(sql`
      SELECT id, number, total_kc, customer_name, paid_on::text AS paid_on, snapshot->'customer'->>'email' AS email
      FROM own_invoice_documents
      WHERE kind = 'invoice' AND state = 'issued'
        AND paid_on IS NOT NULL AND paid_on >= ${THANKS_FROM_DATE}::date AND paid_on >= (now() AT TIME ZONE 'Europe/Prague')::date - 14
        AND sent_at IS NOT NULL AND (sent_at AT TIME ZONE 'Europe/Prague')::date <= paid_on
        AND thanks_sent_at IS NULL
        AND coalesce(snapshot->'customer'->>'email', '') <> ''
      ORDER BY paid_on, number
      LIMIT 20`)
  ).rows as Array<{ id: string; number: string; total_kc: string | number; customer_name: string | null; paid_on: string; email: string }>;

  const sent: string[] = [];
  const { from, replyTo } = invoiceEmailSender(config);
  for (const r of rows) {
    const recipients = resolveRecipients([r.email], config);
    const mail = customerInvoicePaidThanksEmail(
      { invoiceNumber: r.number, amountKc: Number(r.total_kc), paidDate: r.paid_on, customerName: r.customer_name },
      { baseUrl: opts.baseUrl, withheld: recipients.withheld, test: config.testRecipients !== null }
    );
    // Zapsat dřív než odeslat: dva souběžné běhy cronu nesmí poslat dvakrát.
    const claimed = await db.execute(sql`
      UPDATE own_invoice_documents SET thanks_sent_at = now() WHERE id = ${r.id} AND thanks_sent_at IS NULL RETURNING id`);
    if (claimed.rows.length === 0) continue;
    const res = await transport(
      {
        from,
        to: recipients.to,
        bcc: invoiceCopyRecipients(config, recipients.to),
        replyTo,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      },
      `faktura-podekovani-${r.id}`
    );
    if (res.ok) {
      sent.push(r.number);
    } else {
      await db.execute(sql`UPDATE own_invoice_documents SET thanks_sent_at = NULL WHERE id = ${r.id}`);
      console.error("Poděkování za platbu se nepodařilo odeslat", r.number, res.error.slice(0, 200));
    }
  }
  return { sent, skipped: null };
}
