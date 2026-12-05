// Provize Jardy — data pro měsíční e-mail a náhled (Lucie 5. 12. 2026): řádky s datem,
// objednávkou a fakturou, nevyplacené dřívější měsíce. Faktury Jarda otevře na své kartě (bez příloh, Lucie 5. 12.).
import "server-only";
import { loadJardaRewardsData } from "@/lib/data/jardaRewards";
import { invoiceNumbersForOrders, invoicePdfByNumber } from "./jardaInvoices";
import type { Attachment } from "@/lib/eshop/email/resend";
import { jardaMonthlyEmail, type StatementLine } from "./jardaMonthlyEmail";

export const JARDA_EMAIL = "jaroslavblahout@begina.cz";

export async function buildJardaMonthly(target: { year: number; month: number; key: string }, withPdfs: boolean) {
  const data = await loadJardaRewardsData(true);
  const statement = data.statements.find((s) => s.month === target.key);
  const raw = statement?.lines ?? [];
  const invoiceMap = await invoiceNumbersForOrders(raw.map((l) => l.orderId));
  const invoiceOf = (orderId: string) => invoiceMap.get(orderId) ?? null;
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
      const pdf = await invoicePdfByNumber(number);
      if (pdf) attachments.push({ ...pdf, contentType: "application/pdf" });
    }
  }
  return { content, attachments, invoiceNumbers: [...new Set(lines.map((l) => l.invoiceNumber).filter(Boolean))] as string[] };
}
