// Provize Jardy — data pro měsíční e-mail a náhled (Lucie 5. 12. 2026): řádky s datem,
// objednávkou a fakturou, nevyplacené dřívější měsíce a PDF započtených faktur v příloze.
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { loadJardaRewardsData } from "@/lib/data/jardaRewards";
import { ownDocumentPdf } from "@/lib/eshop/invoicing/ownIssue";
import type { Attachment } from "@/lib/eshop/email/resend";
import { jardaMonthlyEmail, type StatementLine } from "./jardaMonthlyEmail";

export const JARDA_EMAIL = "jaroslavblahout@begina.cz";

export async function buildJardaMonthly(target: { year: number; month: number; key: string }, withPdfs: boolean) {
  const data = await loadJardaRewardsData(true);
  const statement = data.statements.find((s) => s.month === target.key);
  const raw = statement?.lines ?? [];
  // číslo faktury: legacy-<číslo> nebo faktura k objednávce
  const orderIds = raw.map((l) => l.orderId).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const invRows = orderIds.length
    ? ((
        await db.execute(sql`SELECT order_id::text AS order_id, invoice_number FROM invoices
          WHERE document_type = 'invoice' AND doc_state = 'issued' AND order_id::text IN (${sql.join(orderIds.map((id) => sql`${id}`), sql`, `)})`)
      ).rows as { order_id: string; invoice_number: string }[])
    : [];
  const invoiceOf = (orderId: string) => (orderId.startsWith("legacy-") ? orderId.slice(7) : invRows.find((r) => r.order_id === orderId)?.invoice_number ?? null);
  const lines: StatementLine[] = raw.map((l) => ({
    customer: l.customer,
    kind: l.kind,
    label: l.label,
    baseKc: l.baseKc,
    percent: l.percent,
    amountKc: l.amountKc,
    orderNumber: l.orderNumber && !l.orderNumber.startsWith("fakt.") ? l.orderNumber : null,
    invoiceNumber: invoiceOf(l.orderId),
    date: l.orderedAt.toISOString().slice(0, 10),
  }));
  // nevyplacené dřívější měsíce: výplaty se odečítají od nejstarších
  let paid = data.summary.paidOutKc;
  const older = data.statements
    .filter((s) => s.month < target.key)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((s) => {
      const cover = Math.min(paid, s.totalKc);
      paid -= cover;
      return { month: s.month, openKc: Math.round((s.totalKc - cover) * 100) / 100 };
    })
    .filter((s) => s.openKc > 0);
  const content = jardaMonthlyEmail({ year: target.year, month: target.month, lines, olderUnpaid: older, pendingProposals: data.proposals.length });

  const attachments: Attachment[] = [];
  if (withPdfs) {
    for (const number of [...new Set(lines.map((l) => l.invoiceNumber).filter((n): n is string => Boolean(n)))]) {
      const own = (await db.execute(sql`SELECT id FROM own_invoice_documents WHERE number = ${number} AND kind = 'invoice' LIMIT 1`)).rows[0] as { id: string } | undefined;
      const pdf = own ? await ownDocumentPdf(db, own.id).catch(() => null) : null;
      if (pdf) {
        attachments.push({ filename: pdf.filename, contentBase64: pdf.contentBase64, contentType: "application/pdf" });
        continue;
      }
      const arch = (await db.execute(sql`SELECT pdf_base64 FROM idoklad_archive WHERE number = ${number} AND pdf_base64 IS NOT NULL LIMIT 1`)).rows[0] as { pdf_base64: string } | undefined;
      if (arch) attachments.push({ filename: `faktura-${number}.pdf`, contentBase64: arch.pdf_base64, contentType: "application/pdf" });
    }
  }
  return { content, attachments, invoiceNumbers: [...new Set(lines.map((l) => l.invoiceNumber).filter(Boolean))] as string[] };
}
