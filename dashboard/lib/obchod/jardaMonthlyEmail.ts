// Měsíční přehled provizí Jardy Blahouta (Lucie 5. 12. 2026): chodí na info@begina.cz
// a Jardovi (ať si to ověří sám), 1. pracovní den od 2. dne v 11:13. Faktury bez příloh —
// Jarda je otevře na své kartě (jen ty své). Od ledna 2027 Jarda na provizi vystavuje doklad. Čistá logika bez DB.
import { isWorkingDay } from "@/lib/eshop/overdueOrders";

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const kc = (n: number) => `${n.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, " ")} Kč`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const czDay = (iso: string) => `${Number(iso.slice(8, 10))}. ${Number(iso.slice(5, 7))}.`;
const monthName = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
export const JARDA_CARD_URL = "https://moje.begina.cz/prace/odmeny";

/** Má se dnes posílat? 1. pracovní den, který je ≥ 2. den v měsíci (a ≤ 5.). */
export function isSendDay(today: { year: number; month: number; day: number }): boolean {
  if (today.day < 2 || today.day > 5) return false;
  const iso = (d: number) => `${today.year}-${String(today.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  if (!isWorkingDay(iso(today.day))) return false;
  for (let d = 2; d < today.day; d += 1) if (isWorkingDay(iso(d))) return false;
  return true;
}

export function previousMonth(today: { year: number; month: number }): { year: number; month: number; key: string } {
  const year = today.month === 1 ? today.year - 1 : today.year;
  const month = today.month === 1 ? 12 : today.month - 1;
  return { year, month, key: `${year}-${String(month).padStart(2, "0")}` };
}

export type StatementLine = {
  customer: string;
  kind: "commission" | "bonus" | "own_sale";
  label: string;
  baseKc: number;
  percent: number | null;
  amountKc: number;
  orderNumber?: string | null;
  invoiceNumber?: string | null;
  date?: string | null;
};

export function describeLine(l: StatementLine): string {
  const ref = [l.date ? czDay(l.date) : null, l.orderNumber ? `objednávka ${l.orderNumber}` : null, l.invoiceNumber ? `faktura ${l.invoiceNumber}` : null].filter(Boolean).join(", ");
  const what = l.kind === "bonus" ? l.label : l.percent !== null ? `${l.percent} % z ${kc(l.baseKc)}` : l.label;
  return `${l.customer}${ref ? ` (${ref})` : ""} – ${what} = ${kc(l.amountKc)}`;
}

export function jardaMonthlyEmail(input: {
  year: number;
  month: number;
  lines: StatementLine[];
  olderUnpaid?: { month: string; openKc: number }[];
  pendingProposals: number;
}): { subject: string; text: string; html: string } {
  const name = `${MONTHS[input.month - 1]} ${input.year}`;
  const monthTotal = Math.round(input.lines.reduce((s, l) => s + l.amountKc, 0) * 100) / 100;
  const older = input.olderUnpaid ?? [];
  const olderTotal = Math.round(older.reduce((s, o) => s + o.openKc, 0) * 100) / 100;
  const payTotal = Math.round((monthTotal + olderTotal) * 100) / 100;
  const dueDay = `15. ${input.month % 12 + 1}.`;
  const rows = input.lines.map(describeLine);
  const olderRows = older.map((o) => `${monthName(o.month)}: ${kc(o.openKc)}`);
  const invoiceNote = input.year > 2026 || (input.year === 2026 && input.month === 12)
    ? "Na celkovou částku prosím vystavte doklad (fakturu) a pošlete ho na info@begina.cz. Provize se vyplácí proti dokladu."
    : null;
  const subject = `Provize Jardy Blahouta – ${name}: ${kc(monthTotal)}`;
  const footer = ["Tým Begina", "+420 774 199 975", "info@begina.cz"];
  const text = [
    "Dobrý den, Jardo,",
    "",
    `posíláme přehled vašich provizí za ${name}. Počítá se jen zaplacené zboží po slevách, bez dopravy. Faktury k ověření najdete na své kartě v MojeBegina (Moje práce → Odměny).`,
    "",
    ...(rows.length ? rows.map((r) => `• ${r}`) : ["• Za tento měsíc žádná provize."]),
    `Za ${name}: ${kc(monthTotal)}`,
    ...(older.length ? ["", "Z dřívějška zatím nevyplaceno:", ...olderRows.map((r) => `• ${r}`)] : []),
    "",
    `Celkem k výplatě do ${dueDay}: ${kc(payTotal)}`,
    ...(invoiceNote ? [invoiceNote] : []),
    ...(input.pendingProposals > 0 ? [`Čeká na potvrzení typu zákazníka: ${input.pendingProposals} (bez potvrzení se nepočítají)`] : []),
    `Faktury a odměny na vaší kartě: ${JARDA_CARD_URL}`,
    "",
    ...footer,
  ].join("\n");
  const li = (r: string) => `<li style="margin:2px 0">${esc(r)}</li>`;
  const html = `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:15px;color:#222;line-height:1.5">
<p style="margin:0 0 10px">Dobrý den, Jardo,</p>
<p style="margin:0 0 12px">posíláme přehled vašich provizí za ${esc(name)}. Počítá se jen zaplacené zboží po slevách, bez dopravy. Faktury k ověření najdete na své kartě v MojeBegina (Moje práce → Odměny).</p>
<h3 style="margin:0 0 4px;font-size:16px">Provize za ${esc(name)}</h3>
<ul style="margin:0 0 6px;padding-left:20px">${rows.length ? rows.map(li).join("") : "<li>Za tento měsíc žádná provize.</li>"}</ul>
<p style="margin:0 0 12px">Za ${esc(name)}: ${esc(kc(monthTotal))}</p>
${older.length ? `<h3 style="margin:0 0 4px;font-size:16px">Z dřívějška zatím nevyplaceno</h3><ul style="margin:0 0 12px;padding-left:20px">${olderRows.map(li).join("")}</ul>` : ""}
<p style="margin:0 0 6px"><b>Celkem k výplatě do ${dueDay}: ${esc(kc(payTotal))}</b></p>
${invoiceNote ? `<p style="margin:0 0 6px"><b>${esc(invoiceNote)}</b></p>` : ""}
${input.pendingProposals > 0 ? `<p style="margin:0 0 6px">Čeká na potvrzení typu zákazníka: ${input.pendingProposals} (bez potvrzení se nepočítají)</p>` : ""}
<p style="margin:0 0 16px"><a href="${JARDA_CARD_URL}">Faktury a odměny na vaší kartě v MojeBegina</a></p>
<p style="margin:0;color:#555;font-size:13px">${footer.map(esc).join("<br>")}</p>
</div>`;
  return { subject, text, html };
}
