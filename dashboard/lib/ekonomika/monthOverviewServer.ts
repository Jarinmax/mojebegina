// Měsíc v kostce — řádky faktur za měsíc (iDoklad archiv + faktury MojeBegina).
// Volající MUSÍ předem ověřit isInvoiceIssuer (jen Jaroslav a Lucie).
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import type { InvoiceLineRow } from "./monthOverview";

export async function loadMonthInvoiceLines(year: number, month: number): Promise<InvoiceLineRow[]> {
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const to = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const result = await db.execute(sql`
    SELECT 'MojeBegina' AS source, o.number, o.issue_date::date::text AS issue_date,
           coalesce(nullif(o.customer_ico, ''), lower(nullif(o.snapshot->'customer'->>'email', '')), o.customer_name) AS customer_key,
           o.customer_name, lower(nullif(o.snapshot->'customer'->>'email', '')) AS email,
           l->>'name' AS item, (l->>'quantity')::numeric AS quantity, (l->>'totalKc')::numeric AS total_kc
    FROM own_invoice_documents o, jsonb_array_elements(o.snapshot->'lines') l
    WHERE o.kind = 'invoice' AND o.state <> 'cancelled' AND o.issue_date >= ${from} AND o.issue_date < ${to}
    UNION ALL
    SELECT 'iDoklad', a.number, a.issue_date::date::text,
           coalesce(nullif(a.partner_ico, ''), lower(nullif(a.partner_email, '')), a.partner_name),
           a.partner_name, lower(nullif(a.partner_email, '')),
           it->>'Name', (it->>'Amount')::numeric, (it->'Prices'->>'TotalWithVat')::numeric
    FROM idoklad_archive a, jsonb_array_elements(a.raw->'Items') it
    WHERE a.doc_kind = 'invoice' AND a.issue_date >= ${from} AND a.issue_date < ${to}
      AND a.number NOT IN (SELECT number FROM own_invoice_documents)`);
  type Row = { source: string; number: string; issue_date: string; customer_key: string | null; customer_name: string | null; email: string | null; item: string | null; quantity: string | number | null; total_kc: string | number | null };
  return (result.rows as Row[]).map((r) => ({
    source: r.source,
    number: r.number,
    issueDate: r.issue_date,
    customerKey: r.customer_key ?? r.customer_name ?? r.number,
    customerName: r.customer_name ?? "",
    email: r.email,
    item: r.item ?? "",
    quantity: Number(r.quantity) || 0,
    totalKc: Number(r.total_kc) || 0,
  }));
}
