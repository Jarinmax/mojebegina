// Měsíc v kostce — e-mail na info@begina.cz poslední den měsíce večer (Lucie 30. 11. 2026):
// krátký souhrn v textu, tabulky v přílohách (Zákazníci PDF, Prodané produkty PDF,
// celý měsíc PDF a Excel). Žádné dlouhé tabulky v těle e-mailu.
import { MONTH_NAMES } from "./economy";
import type { MonthOverview } from "./monthOverviewData";
import { monthOverviewPdf, monthOverviewXlsx } from "./monthOverviewExport";
import type { Attachment } from "@/lib/eshop/email/resend";

const fmt = (kc: number) => `${Math.round(kc).toLocaleString("cs-CZ").replace(/\s/g, " ")} Kč`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function monthPageUrl(d: Pick<MonthOverview, "year" | "month">): string {
  return `https://moje.begina.cz/rizeni-firmy/ekonomika/mesic?rok=${d.year}&mesic=${d.month}`;
}

export function monthOverviewEmailContent(d: MonthOverview): { subject: string; text: string; html: string } {
  const name = `${MONTH_NAMES[d.month - 1]} ${d.year}`;
  const next = MONTH_NAMES[d.month % 12];
  const goods = d.customers.reduce((s, c) => s + c.goodsKc, 0);
  const invoices = d.customers.reduce((s, c) => s + c.invoices.length, 0);
  const diff = (d.incomeHal - d.costHal) / 100;
  const partners = d.customers.filter((c) => c.tier !== "–").map((c) => `${c.name} ${c.tier}`);
  const top = d.products.slice(0, 3).map((p) => `${p.product} (${p.quantity.toLocaleString("cs-CZ")} ks)`);
  const lines: [string, string][] = [
    ["Příjmy", fmt(d.incomeHal / 100)],
    ["Náklady", fmt(d.costHal / 100)],
    ["Rozdíl", `${diff > 0 ? "+" : ""}${fmt(diff)}`],
    ...(d.profit ? ([["Zisk Beginy", fmt(d.profit.profitKc)]] as [string, string][]) : []),
    ["Zákazníci", `${d.customers.length} · ${invoices} faktur · zboží ${fmt(goods)}`],
    ...(top.length ? ([["Nejprodávanější", top.join(", ")]] as [string, string][]) : []),
    [`Partnerská sleva na ${next}`, partners.length ? partners.join(", ") : "nikdo"],
    ...(d.otherKc > 0 ? ([["Montáže a jiné práce", fmt(d.otherKc)]] as [string, string][]) : []),
  ];
  const url = monthPageUrl(d);
  const attachmentsNote = "V příloze: Zákazníci (PDF), Prodané produkty (PDF), celý měsíc (PDF) a Excel.";
  const text = [`Měsíc v kostce – ${name}`, "", ...lines.map(([k, v]) => `${k}: ${v}`), "", attachmentsNote, `V MojeBegina: ${url}`].join("\n");
  const rows = lines.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${esc(k)}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("");
  const html = `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:15px;color:#222">
<h2 style="margin:0 0 12px">Měsíc v kostce – ${esc(name)}</h2>
<table style="border-collapse:collapse">${rows}</table>
<p style="margin:16px 0 4px">${esc(attachmentsNote)}</p>
<p style="margin:0"><a href="${url}">Otevřít měsíc v MojeBegina</a></p>
</div>`;
  return { subject: `Měsíc v kostce – ${name}`, text, html };
}

export async function monthOverviewAttachments(d: MonthOverview): Promise<Attachment[]> {
  const ym = `${d.year}-${String(d.month).padStart(2, "0")}`;
  const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
  const pdf = "application/pdf";
  return [
    { filename: `begina-zakaznici-${ym}.pdf`, contentBase64: b64(await monthOverviewPdf(d, "zakaznici")), contentType: pdf },
    { filename: `begina-produkty-${ym}.pdf`, contentBase64: b64(await monthOverviewPdf(d, "produkty")), contentType: pdf },
    { filename: `begina-mesic-${ym}.pdf`, contentBase64: b64(await monthOverviewPdf(d)), contentType: pdf },
    { filename: `begina-mesic-${ym}.xlsx`, contentBase64: b64(monthOverviewXlsx(d)), contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  ];
}
