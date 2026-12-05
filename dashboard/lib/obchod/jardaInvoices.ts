// Faktury k Jardovým provizím (Lucie 5. 12. 2026): Jarda vidí na své kartě jen PDF faktur,
// ze kterých se mu počítá provize — nic jiného. Kontrolu dělá i server (route faktura/[cislo]).
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { loadJardaRewardsData } from "@/lib/data/jardaRewards";
import { ownDocumentPdf } from "@/lib/eshop/invoicing/ownIssue";

/** orderId (nebo legacy-<číslo>) → číslo faktury. */
export async function invoiceNumbersForOrders(orderIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const real: string[] = [];
  for (const id of orderIds) {
    if (id.startsWith("legacy-")) map.set(id, id.slice(7));
    else if (/^[0-9a-f-]{36}$/i.test(id)) real.push(id);
  }
  if (real.length) {
    const rows = (
      await db.execute(sql`SELECT order_id::text AS order_id, invoice_number FROM invoices
        WHERE document_type = 'invoice' AND doc_state = 'issued' AND invoice_number IS NOT NULL
          AND order_id::text IN (${sql.join(real.map((id) => sql`${id}`), sql`, `)})`)
    ).rows as { order_id: string; invoice_number: string }[];
    for (const r of rows) map.set(r.order_id, r.invoice_number);
  }
  return map;
}

/** Čísla faktur, ze kterých se Jardovi počítá provize (jediné, které smí otevřít). */
export async function jardaAllowedInvoiceNumbers(): Promise<Set<string>> {
  const data = await loadJardaRewardsData(true);
  const ids = data.statements.flatMap((s) => s.lines.filter((l) => l.kind !== "own_sale").map((l) => l.orderId));
  return new Set((await invoiceNumbersForOrders(ids)).values());
}

/** PDF faktury podle čísla: vlastní faktura MojeBegina, jinak archiv iDokladu. */
export async function invoicePdfByNumber(number: string): Promise<{ filename: string; contentBase64: string } | null> {
  if (!/^\d{6,10}$/.test(number)) return null;
  const own = (await db.execute(sql`SELECT id FROM own_invoice_documents WHERE number = ${number} AND kind = 'invoice' LIMIT 1`)).rows[0] as { id: string } | undefined;
  const pdf = own ? await ownDocumentPdf(db, own.id).catch(() => null) : null;
  if (pdf) return { filename: pdf.filename, contentBase64: pdf.contentBase64 };
  const arch = (await db.execute(sql`SELECT pdf_base64 FROM idoklad_archive WHERE number = ${number} AND pdf_base64 IS NOT NULL LIMIT 1`)).rows[0] as { pdf_base64: string } | undefined;
  return arch ? { filename: `faktura-${number}.pdf`, contentBase64: arch.pdf_base64 } : null;
}

export const jardaInvoicePath = (number: string) => `/api/prace/odmeny/faktura/${number}`;
