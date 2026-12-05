// Měsíční přehled provizí Jardy Blahouta na info@begina.cz (Lucie 5. 12. 2026):
// počítá se samo podle smlouvy (jardaRewardsValidation.ts), chodí 1. pracovní den
// od 2. dne měsíce v 11:13, nejpozději do 5. Čistá logika bez DB.
import { isWorkingDay } from "@/lib/eshop/overdueOrders";

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const kc = (n: number) => `${n.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, " ")} Kč`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const JARDA_CARD_URL = "https://moje.begina.cz/rizeni-firmy/obchod";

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

export type StatementLine = { orderNumber?: string | null; customer: string; kind: "commission" | "bonus" | "own_sale"; label: string; baseKc: number; percent: number | null; amountKc: number };

export function jardaMonthlyEmail(input: {
  year: number;
  month: number;
  lines: StatementLine[];
  pendingProposals: number;
  remainingKc: number;
}): { subject: string; text: string; html: string } {
  const name = `${MONTHS[input.month - 1]} ${input.year}`;
  const total = Math.round(input.lines.reduce((s, l) => s + l.amountKc, 0) * 100) / 100;
  const describe = (l: StatementLine) =>
    l.kind === "bonus"
      ? `${l.customer} – ${l.label} = ${kc(l.amountKc)}`
      : `${l.customer}${l.orderNumber ? ` – obj. ${l.orderNumber}` : ""} – ${l.percent !== null ? `${l.percent} % z ${kc(l.baseKc)}` : l.label} = ${kc(l.amountKc)}`;
  const rows = input.lines.map(describe);
  const subject = `Provize Jardy Blahouta – ${name}: ${kc(total)}`;
  const footer = ["Tým Begina", "+420 774 199 975", "info@begina.cz"];
  const text = [
    `Přehled provizí Jardy Blahouta za ${name}`,
    "Počítá se jen zaplacené zboží po slevách, bez dopravy.",
    "",
    ...(rows.length ? rows.map((r) => `• ${r}`) : ["• Za tento měsíc žádná provize."]),
    "",
    `Celkem k výplatě do 15. ${input.month % 12 + 1}.: ${kc(total)}`,
    ...(input.pendingProposals > 0 ? [`Čeká na potvrzení typu zákazníka: ${input.pendingProposals} (bez potvrzení se nepočítají)`] : []),
    `Celkem dosud nevyplaceno: ${kc(input.remainingKc)}`,
    `Jardova karta: ${JARDA_CARD_URL}`,
    "",
    ...footer,
  ].join("\n");
  const dueDay = `15. ${input.month % 12 + 1}.`;
  const html = `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:15px;color:#222;line-height:1.5">
<h2 style="margin:0 0 4px;font-size:18px">Provize Jardy Blahouta – ${esc(name)}</h2>
<p style="margin:0 0 12px;color:#666;font-size:13px">Počítá se jen zaplacené zboží po slevách, bez dopravy.</p>
<ul style="margin:0 0 12px;padding-left:20px">${rows.length ? rows.map((r) => `<li style="margin:2px 0">${esc(r)}</li>`).join("") : "<li>Za tento měsíc žádná provize.</li>"}</ul>
<p style="margin:0 0 6px"><b>Celkem k výplatě do ${dueDay}: ${esc(kc(total))}</b></p>
${input.pendingProposals > 0 ? `<p style="margin:0 0 6px"><b>Čeká na potvrzení typu zákazníka: ${input.pendingProposals}</b> (bez potvrzení se nepočítají)</p>` : ""}
<p style="margin:0 0 6px;color:#444">Celkem dosud nevyplaceno: ${esc(kc(input.remainingKc))}</p>
<p style="margin:0 0 16px"><a href="${JARDA_CARD_URL}">Otevřít Jardovu kartu v MojeBegina</a></p>
<p style="margin:0;color:#555;font-size:13px">${footer.map(esc).join("<br>")}</p>
</div>`;
  return { subject, text, html };
}
