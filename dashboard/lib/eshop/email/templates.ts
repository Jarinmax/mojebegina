// ESHOP 1.0 — obsah e-mailů k objednávce (čisté funkce, bez I/O).
//
// Zákazník: potvrzení přijetí objednávky. Stav platby se bere VÝHRADNĚ
// z objednávky v DB — „Zaplaceno“ jen když payment_status = 'paid' (u karty
// to nastavuje až ověřený webhook Stripe).
// Begina: stručné interní upozornění s odkazem na detail v MojeBegina.
import { formatKc } from "@/lib/format";
import { formatIban, formatPragueDate, type TransferInfo } from "../bankTransfer";
import { formatSubmittedAt, statementLines, type WithdrawalStatement } from "../withdrawal";
import { WITHDRAWAL_PAGE_PATH } from "../content/withdrawalForm";
import { eshopAbsoluteUrl, orderStatusPath } from "../paths";
import {
  billingBlock,
  contactBlock,
  deliveryBlock,
  isPickup,
  partyBlockText,
  shippingMethodText,
  type OrderPartiesSource,
  type PartyBlock,
} from "../orderParties";
import { displayItemName } from "../packageLabel";
import { customerGreeting } from "./greeting";
import { isSlovakAddress, slovakiaSelfTransport, SLOVAKIA_SELF_TRANSPORT_SUMMARY } from "../shipping";

export type EmailOrder = {
  id: string;
  orderNumber: number | null;
  paymentVs: string | null;
  /** objednávka importovaná z WooCommerce (begina.cz) — číslo tam; jinak null */
  externalWooCommerceId?: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone?: string | null;
  recipientName?: string | null;
  recipientCompany?: string | null;
  recipientAddress: string | null;
  recipientPhone?: string | null;
  billingName?: string | null;
  billingCompany?: string | null;
  billingIco?: string | null;
  billingDic?: string | null;
  billingStreet?: string | null;
  billingCity?: string | null;
  billingZip?: string | null;
  billingCountry?: string | null;
  deliverySameAsBilling?: boolean | null;
  shippingMethodCode: string | null;
  shippingMethodLabel: string | null;
  paymentMethodCode: string | null;
  paymentMethodLabel: string | null;
  paymentStatus: string;
  orderedAt: Date;
  subtotalKc: number;
  discountKc: number;
  shippingKc: number;
  totalKc: number;
  customerNote: string | null;
  items: { name: string; quantity: number; unitPriceKc: number; lineTotalKc: number }[];
  /** % automatické partnerské slevy uplatněné v objednávce (Lucie 24. 11. 2026), jinak null. */
  partnerPercent?: number | null;
};

/** Popisek řádku slevy: u partnerské slevy „Partnerská sleva 3 %“, jinak „Sleva“. */
function discountLabel(order: EmailOrder): string {
  return order.partnerPercent ? `Partnerská sleva ${order.partnerPercent} %` : "Sleva";
}

/** Věta do potvrzení objednávky, aby zákazník věděl, že slevu dostal (i když je odhlášený z e-mailů). */
export function partnerAppliedSentence(percent: number): string {
  return `Za Vaše nákupy v minulém měsíci jsme Vám automaticky odečetli partnerskou slevu ${percent} %.`;
}

export type RenderedEmail = { subject: string; html: string; text: string };

type Context = {
  baseUrl: string;
  /** Testovací režim: komu by e-mail šel v ostrém provozu (prázdné = ostrý / povolený příjemce). */
  withheld: string[];
  /** true = Preview (testovací režim) — předmět dostane [TEST]. */
  test: boolean;
};

/** Číslo objednávky, dokud není číslování zapnuté, krátká reference z id. */
export function orderReference(order: Pick<EmailOrder, "id" | "orderNumber" | "externalWooCommerceId">): string {
  if (order.externalWooCommerceId) return order.externalWooCommerceId;
  return order.orderNumber !== null ? String(order.orderNumber) : order.id.slice(0, 8);
}

export function paymentStateLabel(order: Pick<EmailOrder, "paymentStatus" | "paymentMethodCode">): string {
  if (order.paymentStatus === "paid") {
    return order.paymentMethodCode === "karta" ? "Zaplaceno kartou" : "Zaplaceno";
  }
  if (order.paymentStatus === "refunded") return "Vráceno";
  return order.paymentMethodCode === "karta" ? "Čeká na platbu kartou" : "Čeká na platbu převodem";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Sloupce objednávky pro bloky Fakturační / Doručovací / Kontakt (orderParties.ts). */
function parties(order: EmailOrder): OrderPartiesSource {
  return {
    ...order,
    contactPhone: order.contactPhone ?? null,
    recipientName: order.recipientName ?? null,
    recipientPhone: order.recipientPhone ?? null,
  };
}

/** Způsob dopravy samostatně — adresa je ve vlastním bloku / řádku. */
function deliveryText(order: EmailOrder): string {
  return shippingMethodText(order);
}

/** Doručení na jeden řádek pro kratší e-maily (platba přijata, náhradní objednávka). */
function deliveryAddressText(order: EmailOrder): string {
  const block = deliveryBlock(parties(order));
  return block.lines.length > 0 ? block.lines.join(", ") : "—";
}

/** Lucie 10. 12. 2026: doručení na jeden krátký řádek (bez země a telefonu). */
export function compactDeliveryLine(order: OrderPartiesSource): string {
  const block = deliveryBlock(order);
  const lines = block.lines.filter((line) => !line.startsWith("Tel.:") && line !== "Česká republika");
  return lines.length > 0 ? lines.join(", ") : "—";
}

/**
 * Fakturační údaje na jeden řádek — jen když je co říct: nákup na firmu
 * („ČAJ RUM BUM, IČO 76442535“) nebo jiná adresa než doručovací.
 */
export function compactBillingLine(order: OrderPartiesSource): string | null {
  const block = billingBlock(order);
  if (block.missing.length > 0) return null;
  const company = order.billingCompany?.trim();
  const ico = order.billingIco?.trim();
  if (company) return [company, ico ? `IČO ${ico}` : null].filter(Boolean).join(", ");
  // soukromá osoba: jen když výslovně zadala jinou adresu než doručovací
  if (order.deliverySameAsBilling !== false) return null;
  const lines = block.lines.filter((line) => !line.startsWith("IČO") && !line.startsWith("DIČ") && line !== "Česká republika");
  return lines.join(", ");
}

/** Krátký výčet položek do úvodního řádku: „Dýňová polévka – 3 l, Špenátová polévka – 3 l“. */
function itemsSummary(order: EmailOrder): string {
  const names = order.items.map((item) => `${item.quantity > 1 ? `${item.quantity}× ` : ""}${displayItemName(item.name)}`);
  return names.length > 3 ? `${names.slice(0, 3).join(", ")} a další` : names.join(", ");
}

/**
 * Bloky údajů pod sebou (jedna kolona — dobře čitelné i na mobilu):
 * nadpis, řádky jako na obálce, poznámka a výslovně, co chybí.
 */
function partyBlocksHtml(blocks: PartyBlock[]): string {
  return blocks
    .map((block) => {
      const lines = block.lines.map((line) => `<div>${escapeHtml(line)}</div>`).join("");
      const note = block.note ? `<div style="color:#404040;font-size:13px;margin-top:2px;">${escapeHtml(block.note)}</div>` : "";
      const missing =
        block.missing.length > 0
          ? `<div style="color:#B40001;font-size:13px;margin-top:4px;"><strong>Chybí:</strong> ${escapeHtml(block.missing.join("; "))}</div>`
          : "";
      return (
        `<tr><td style="padding:10px 12px;border:1px solid #EDEDED;border-radius:8px;font-size:14px;line-height:1.45;color:#1A1A1A;word-break:break-word;">` +
        `<div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.4px;color:#404040;margin-bottom:4px;">${escapeHtml(block.title)}</div>` +
        `${lines || "<div>—</div>"}${note}${missing}</td></tr><tr><td style="height:8px"></td></tr>`
      );
    })
    .join("");
}

function partyBlocksTable(blocks: PartyBlock[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;">${partyBlocksHtml(blocks)}</table>`;
}

function partyBlocksText(blocks: PartyBlock[]): string {
  return blocks.map(partyBlockText).join("\n\n");
}

function subjectPrefix(ctx: Context): string {
  return ctx.test ? "[TEST] " : "";
}

// ---------- společné kusy HTML ----------

const FONT = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

function testBanner(ctx: Context): string {
  if (!ctx.test) return "";
  const target = ctx.withheld.length > 0 ? `V ostrém provozu by šel na: <strong>${escapeHtml(ctx.withheld.join(", "))}</strong>.` : "";
  return `<tr><td style="background:#FCE2E1;color:#B40001;padding:10px 16px;font-size:13px;border-radius:8px;">
TESTOVACÍ E-MAIL z Preview (MojeBegina). ${target}</td></tr><tr><td style="height:16px"></td></tr>`;
}

function testBannerText(ctx: Context): string {
  if (!ctx.test) return "";
  const target = ctx.withheld.length > 0 ? ` V ostrém provozu by šel na: ${ctx.withheld.join(", ")}.` : "";
  return `*** TESTOVACÍ E-MAIL z Preview (MojeBegina).${target} ***\n\n`;
}

/** Slovenská adresa s vlastní dopravou zákazníka — doprava NENÍ zdarma, platí ji dopravci. */
export function isSlovakSelfTransportOrder(order: Pick<EmailOrder, "recipientAddress" | "shippingMethodCode" | "shippingKc">): boolean {
  return order.shippingMethodCode === "rozvoz" && order.shippingKc === 0 && isSlovakAddress(order.recipientAddress) && slovakiaSelfTransport("sk");
}

function shippingPriceText(order: EmailOrder): string {
  if (order.shippingKc > 0) return formatKc(order.shippingKc);
  return isSlovakSelfTransportOrder(order) ? SLOVAKIA_SELF_TRANSPORT_SUMMARY : "zdarma";
}

function itemsTable(order: EmailOrder): string {
  const row = (left: string, right: string, bold = false) =>
    `<tr><td style="padding:6px 0;border-bottom:1px solid #EDEDED;${bold ? "font-weight:600;" : ""}">${left}</td>` +
    `<td style="padding:6px 0;border-bottom:1px solid #EDEDED;text-align:right;white-space:nowrap;${bold ? "font-weight:600;" : ""}">${right}</td></tr>`;
  const lines = order.items.map((item) =>
    row(`${item.quantity}× ${escapeHtml(displayItemName(item.name))}`, escapeHtml(formatKc(item.lineTotalKc)))
  );
  if (order.discountKc > 0) lines.push(row(escapeHtml(discountLabel(order)), escapeHtml(`−${formatKc(order.discountKc)}`)));
  lines.push(row(escapeHtml(order.shippingMethodLabel ?? "Doprava"), escapeHtml(shippingPriceText(order))));
  lines.push(row("Celkem", escapeHtml(formatKc(order.totalKc)), true));
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#1A1A1A;">${lines.join("")}</table>`;
}

function itemsText(order: EmailOrder): string {
  const lines = order.items.map((item) => `- ${item.quantity}× ${displayItemName(item.name)}: ${formatKc(item.lineTotalKc)}`);
  if (order.discountKc > 0) lines.push(`- ${discountLabel(order)}: −${formatKc(order.discountKc)}`);
  lines.push(`- ${order.shippingMethodLabel ?? "Doprava"}: ${shippingPriceText(order)}`);
  lines.push(`Celkem: ${formatKc(order.totalKc)}`);
  return lines.join("\n");
}

function detailsTable(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#1A1A1A;">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#404040;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td>` +
        `<td style="padding:4px 0;white-space:pre-wrap;">${escapeHtml(value)}</td></tr>`
    )
    .join("")}</table>`;
}

/** Lucie 10. 12. 2026: krátký úvodní řádek, který pošta ukáže v seznamu místo slepené tabulky. */
function preheaderHtml(preheader: string | undefined): string {
  return preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#F7F7F7;">${escapeHtml(preheader)}</div>\n`
    : "";
}

function layout(ctx: Context, body: string, preheader?: string): string {
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F7F7;${FONT}">
${preheaderHtml(preheader)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F7F7;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:12px;padding:24px;${FONT}">
${testBanner(ctx)}
<tr><td style="font-size:20px;font-weight:700;letter-spacing:0.5px;color:#000000;padding-bottom:16px;">BEGINA</td></tr>
${body}
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#000000;color:#FFFFFF;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600;">${escapeHtml(label)}</a>`;
}

// ---------- zákazník ----------

/** Platební údaje k převodu: text vždy, QR jen když je k dispozici (obrázek vložený přes Content-ID). */
function paymentInstructions(
  order: EmailOrder,
  transfer: TransferInfo | null,
  qrContentId: string | null
): { html: string; text: string } {
  if (order.paymentStatus === "paid") {
    return { html: "", text: "" };
  }
  if (order.paymentMethodCode === "karta") {
    const text = "Platba kartou zatím nebyla dokončena. Zaplatit můžete na stránce objednávky.";
    return { html: `<p style="font-size:14px;margin:0 0 12px;">${text}</p>`, text: `${text}\n\n` };
  }
  if (!transfer) {
    const text = "Platební údaje pro převod vám pošleme co nejdříve. Objednávku vyřídíme po připsání platby.";
    return { html: `<p style="font-size:14px;margin:0 0 12px;">${text}</p>`, text: `${text}\n\n` };
  }
  const lines: [string, string][] = [];
  if (transfer.account) lines.push(["Číslo účtu", transfer.account]);
  if (transfer.iban) lines.push(["IBAN", formatIban(transfer.iban)]);
  lines.push(["Částka", formatKc(transfer.amountKc)]);
  if (transfer.variableSymbol) lines.push(["Variabilní symbol", transfer.variableSymbol]);
  else lines.push(["Zpráva pro příjemce", transfer.message]);
  lines.push(["Splatnost", formatPragueDate(transfer.dueAt)]);
  const after = "Objednávku vyřídíme po připsání platby na účet.";
  const qr =
    qrContentId && transfer.spayd
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:12px 0 4px;"><tr><td style="padding:8px;border:1px solid #EDEDED;border-radius:8px;background:#FFFFFF;">` +
        `<img src="cid:${qrContentId}" width="180" height="180" alt="QR Platba" style="display:block;width:180px;height:180px;border:0;"></td></tr></table>` +
        `<p style="font-size:13px;color:#404040;margin:0 0 12px;">QR kód naskenujte v aplikaci své banky (QR Platba).</p>`
      : "";
  return {
    html:
      `<p style="font-size:14px;margin:0 0 8px;font-weight:600;">Platba převodem</p>${detailsTable(lines)}${qr}` +
      `<p style="font-size:14px;margin:8px 0 16px;">${after}</p>`,
    text: `Platba převodem\n${lines.map(([l, v]) => `${l}: ${v}`).join("\n")}\n${after}\n\n`,
  };
}

export type CustomerEmailContext = Context & {
  transfer: TransferInfo | null;
  qrContentId: string | null;
  /** číslo faktury v příloze (ostrý provoz, faktura z iDokladu) */
  invoiceNumber?: string | null;
  /**
   * Obchodní podmínky ve znění, se kterým zákazník souhlasil (potvrzení
   * objednávky): attached = PDF je v příloze; jinak jen odkaz ke stažení.
   */
  terms?: { effectiveLabel: string; withWithdrawalForm: boolean; path: string; attached: boolean } | null;
  /** první objednávka zákazníka v e-shopu: přidat představení partnerského programu (Lucie 15. 11. 2026) */
  partnerIntro?: boolean;
};

/** Věta o obchodních podmínkách v potvrzení (příloha, případně jen odkaz). */
function termsSentence(terms: NonNullable<CustomerEmailContext["terms"]>): string {
  const what = `obchodní podmínky ve znění účinném od ${terms.effectiveLabel}, se kterými jste při objednávce souhlasili${
    terms.withWithdrawalForm ? ", včetně vzorového formuláře pro odstoupení od smlouvy" : ""
  }`;
  return terms.attached ? `V příloze posíláme ${what}.` : `Ke stažení jsou ${what}:`;
}

/** Věta o přiložené faktuře (PDF posílá MojeBegina, ne iDoklad). */
function invoiceSentence(invoiceNumber: string | null | undefined): string {
  return invoiceNumber ? `V příloze posíláme fakturu č. ${invoiceNumber}.` : "";
}

/** Představení partnerského programu novým zákazníkům (znění schválila Lucie 15. 11. 2026). */
export const PARTNER_INTRO_TEXT =
  "Rádi bychom Vám představili náš partnerský program: čím víc v e-shopu za měsíc nakoupíte, tím větší slevu máte na další měsíc (3 až 7 %). Jak to funguje:";

export function customerOrderEmail(order: EmailOrder, ctx: CustomerEmailContext): RenderedEmail {
  const reference = orderReference(order);
  const paid = order.paymentStatus === "paid";
  const subject = `${subjectPrefix(ctx)}${paid ? `Objednávka ${reference} je zaplacená — děkujeme` : `Přijali jsme vaši objednávku ${reference}`}`;
  const intro =
    (paid
      ? "Děkujeme za objednávku. Begina ji přijala a platbu jsme obdrželi — objednávku připravujeme."
      : "Děkujeme za objednávku. Begina ji přijala a připravíme ji po zaplacení.") +
    (paid && ctx.invoiceNumber ? ` ${invoiceSentence(ctx.invoiceNumber)}` : "") +
    (order.partnerPercent && order.discountKc > 0 ? ` ${partnerAppliedSentence(order.partnerPercent)}` : "");
  const statusUrl = eshopAbsoluteUrl(ctx.baseUrl, orderStatusPath(order.id));
  const withdrawUrl = eshopAbsoluteUrl(
    ctx.baseUrl,
    `${WITHDRAWAL_PAGE_PATH}${order.orderNumber ? `?objednavka=${order.orderNumber}` : ""}`
  );
  // Lucie 10. 12. 2026: místo tří rámečků (fakturační, doručovací, kontakt) krátké řádky.
  const billingLine = compactBillingLine(parties(order));
  const details: [string, string][] = [
    ["Objednávka", reference],
    // způsob dopravy a cena jsou v tabulce položek — tady jen kam
    [isPickup(order) ? "Vyzvednutí" : "Doručíme na", compactDeliveryLine(parties(order))],
    ...(billingLine ? ([["Faktura na", billingLine]] as [string, string][]) : []),
    ["Platba", paymentStateLabel(order)],
  ];
  if (order.customerNote) details.push(["Vaše poznámka", order.customerNote]);
  const instructions = paymentInstructions(order, ctx.transfer, ctx.qrContentId);
  const preheader = `${itemsSummary(order)} · ${formatKc(order.totalKc)} · ${paid ? "zaplaceno" : paymentStateLabel(order).toLowerCase()}`;
  const greeting = customerGreeting(order.contactName);
  const termsUrl = ctx.terms ? eshopAbsoluteUrl(ctx.baseUrl, ctx.terms.path) : null;
  const termsHtml =
    ctx.terms && termsUrl
      ? `<p style="margin:0 0 16px;color:#404040;font-size:13px;">${escapeHtml(termsSentence(ctx.terms))}${
          ctx.terms.attached ? " Najdete je také na " : " "
        }<a href="${escapeHtml(termsUrl)}" style="color:#404040;">${escapeHtml(termsUrl)}</a>.</p>\n`
      : "";
  const termsText =
    ctx.terms && termsUrl
      ? `${termsSentence(ctx.terms)}${ctx.terms.attached ? " Najdete je také na" : ""} ${termsUrl}\n\n`
      : "";

  const partnerUrl = eshopAbsoluteUrl(ctx.baseUrl, "/partnersky-program");
  const partnerHtml = ctx.partnerIntro
    ? `<p style="margin:0 0 16px;">${escapeHtml(PARTNER_INTRO_TEXT)} <a href="${escapeHtml(partnerUrl)}" style="color:#1A1A1A;">${escapeHtml(partnerUrl)}</a></p>\n`
    : "";
  const partnerText = ctx.partnerIntro ? `${PARTNER_INTRO_TEXT} ${partnerUrl}\n\n` : "";

  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;">${escapeHtml(intro)}</p>
${partnerHtml}${itemsTable(order)}
<div style="height:16px"></div>
${detailsTable(details)}
<div style="height:16px"></div>
${instructions.html}
<p style="margin:0 0 16px;">${button(statusUrl, "Stav objednávky")}</p>
${termsHtml}<p style="margin:0 0 16px;color:#404040;font-size:13px;">Odstoupit od smlouvy můžete online: <a href="${escapeHtml(withdrawUrl)}" style="color:#404040;">${escapeHtml(withdrawUrl)}</a></p>
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`,
    preheader
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n${partnerText}${itemsText(order)}\n\n` +
    details.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${instructions.text}Stav objednávky: ${statusUrl}\n\n${termsText}Odstoupit od smlouvy můžete online: ${withdrawUrl}\n\nS dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

// ---------- interně pro Beginu ----------

export function internalOrderEmail(order: EmailOrder, ctx: Context & { transfer?: TransferInfo | null }): RenderedEmail {
  const reference = orderReference(order);
  const payment = paymentStateLabel(order);
  const subject = `${subjectPrefix(ctx)}Nová objednávka ${reference} — ${formatKc(order.totalKc)} — ${payment}`;
  const adminUrl = `${ctx.baseUrl}/rizeni-firmy/objednavky/${order.id}`;
  const details: [string, string][] = [
    ["Částka", formatKc(order.totalKc)],
    ["Doprava", deliveryText(order)],
    ["Platba", `${order.paymentMethodLabel ?? "—"} — ${payment}`],
    ["Poznámka zákazníka", order.customerNote ?? "—"],
  ];
  if (ctx.transfer) {
    details.splice(3, 0, ["Splatnost", formatPragueDate(ctx.transfer.dueAt)]);
    if (ctx.transfer.variableSymbol) details.splice(3, 0, ["Variabilní symbol", ctx.transfer.variableSymbol]);
  }
  // komu fakturu, komu a kam zásilku, jak zákazníka zastihnout
  const blocks = [billingBlock(parties(order)), deliveryBlock(parties(order)), contactBlock(parties(order))];
  const reminder =
    order.paymentStatus !== "paid" && order.paymentMethodCode !== "karta" && !ctx.transfer
      ? "Zákazník čeká na platební údaje k převodu — v potvrzení je neměl (chybí nastavený účet)."
      : "";

  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 16px;font-weight:600;">Nová objednávka z e-shopu (${escapeHtml(reference)})</p>
${detailsTable(details)}
<div style="height:16px"></div>
${partyBlocksTable(blocks)}
<div style="height:8px"></div>
${itemsTable(order)}
<div style="height:16px"></div>
${reminder ? `<p style="margin:0 0 16px;color:#404040;">${escapeHtml(reminder)}</p>` : ""}
<p style="margin:0;">${button(adminUrl, "Otevřít v MojeBegina")}</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `Nová objednávka z e-shopu (${reference})\n\n` +
    details.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${partyBlocksText(blocks)}` +
    `\n\n${itemsText(order)}\n\n${reminder ? `${reminder}\n\n` : ""}Detail v MojeBegina: ${adminUrl}\n`;
  return { subject, html, text };
}

/** Úvod e-mailu s fakturou při expedici — podle způsobu dopravy. */
export function lateInvoiceIntro(order: Pick<EmailOrder, "shippingMethodCode" | "shippingMethodLabel" | "externalWooCommerceId">): string {
  if (order.externalWooCommerceId) return "Posíláme vám fakturu k vaší objednávce.";
  const code = order.shippingMethodCode ?? "";
  const label = (order.shippingMethodLabel ?? "").toLowerCase();
  if (code === "osobni-odber" || /osobn/.test(label)) return "Vaši objednávku jsme vám předali. Děkujeme a dobrou chuť!";
  if (code === "zasilkovna") return "Vaši objednávku jsme předali Zásilkovně a je na cestě k vám.";
  return "Vaši objednávku jsme předali dopravci a je na cestě k vám.";
}

// ---------- zákazník: platba přijata (ruční označení v MojeBegina) ----------

export function customerPaymentReceivedEmail(
  order: EmailOrder,
  ctx: Context & { invoiceNumber?: string | null; late?: boolean }
): RenderedEmail {
  const reference = orderReference(order);
  // „late“: faktura vznikla až po potvrzení platby — posílá se zvlášť (expedice)
  if (ctx.late) return lateInvoiceEmail(order, ctx, reference);
  // Lucie 8. 12. 2026: krátce — platba přijata, objednávku připravujeme;
  // bez opakování celé objednávky (v kopii vypadala jako nová objednávka).
  const subject = `${subjectPrefix(ctx)}Platba přijata – objednávka ${reference}`;
  const intro =
    `Děkujeme. Platbu ve výši ${formatKc(order.totalKc)} za vaši objednávku č. ${reference} jsme přijali. Objednávku připravujeme.` +
    (ctx.invoiceNumber ? ` ${invoiceSentence(ctx.invoiceNumber)}` : "");
  const statusUrl = order.externalWooCommerceId ? null : eshopAbsoluteUrl(ctx.baseUrl, orderStatusPath(order.id));
  const greeting = customerGreeting(order.contactName);
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;">${escapeHtml(intro)}</p>
${statusUrl ? `<p style="margin:0 0 16px;">${button(statusUrl, "Stav objednávky")}</p>` : ""}
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`,
    `Platba ${formatKc(order.totalKc)} přijata · objednávku připravujeme`
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n${statusUrl ? `Stav objednávky: ${statusUrl}\n\n` : ""}S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

/** Faktura k objednávce (posílá se s expedicí) — beze změny od 3. 12. 2026. */
function lateInvoiceEmail(order: EmailOrder, ctx: Context & { invoiceNumber?: string | null }, reference: string): RenderedEmail {
  const subject = `${subjectPrefix(ctx)}Faktura k objednávce ${reference}`;
  const intro =
    lateInvoiceIntro(order) +
    (ctx.invoiceNumber ? ` ${invoiceSentence(ctx.invoiceNumber)}` : "") +
    (ctx.invoiceNumber ? " Faktura je už uhrazená, nic dalšího neplaťte." : "");
  // import z WooCommerce: stránka stavu objednávky v novém e-shopu neexistuje
  const statusUrl = order.externalWooCommerceId ? null : eshopAbsoluteUrl(ctx.baseUrl, orderStatusPath(order.id));
  // Lucie 10. 12. 2026: bez opakování položek a údajů — všechno je ve faktuře v příloze.
  const greeting = customerGreeting(order.contactName);
  const preheader = ctx.invoiceNumber
    ? `Objednávka je na cestě · faktura č. ${ctx.invoiceNumber} v příloze · uhrazeno`
    : `Objednávka ${reference} je na cestě`;
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;">${escapeHtml(intro)}</p>
${statusUrl ? `<p style="margin:0 0 16px;">${button(statusUrl, "Stav objednávky")}</p>` : ""}
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`,
    preheader
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n${statusUrl ? `Stav objednávky: ${statusUrl}\n\n` : ""}S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

// ---------- zákazník: poděkování za zaplacenou fakturu (Lucie 5. 12. 2026) ----------

export type InvoicePaidThanksInfo = {
  invoiceNumber: string;
  amountKc: number;
  paidDate: string; // YYYY-MM-DD
  customerName: string | null;
};

/** Zboží už zákazník má, faktura mu odešla dřív – teď přišla platba (často po upomínce). */
export function customerInvoicePaidThanksEmail(info: InvoicePaidThanksInfo, ctx: Context): RenderedEmail {
  const subject = `${subjectPrefix(ctx)}Děkujeme za platbu – faktura ${info.invoiceNumber}`;
  const greeting = customerGreeting(info.customerName);
  const day = (iso: string) => iso.split("-").reverse().map(Number).join(". ");
  const intro = `Vaši platbu ${formatKc(info.amountKc)} za fakturu ${info.invoiceNumber} jsme přijali, děkujeme. Faktura je tím uhrazená.`;
  const details: [string, string][] = [
    ["Faktura", info.invoiceNumber],
    ["Uhrazeno", formatKc(info.amountKc)],
    ["Platba přišla", day(info.paidDate)],
  ];
  const outro = "Těšíme se na další objednávku.";
  const contact = "S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.";
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;">${escapeHtml(intro)}</p>
${detailsTable(details)}
<div style="height:16px"></div>
<p style="margin:0 0 16px;">${escapeHtml(outro)}</p>
<p style="margin:0;color:#404040;font-size:13px;">${escapeHtml(contact)}<br>Tým Begina · +420 774 199 975 · info@begina.cz · www.begina.cz</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n` +
    details.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${outro}\n\n${contact}\nTým Begina · +420 774 199 975 · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

// ---------- zákazník: odměna za doporučení (Lucie + Jarin 8. 12. 2026) ----------

export type ReferralRewardInfo = {
  /** komu e-mail jde (doporučující) – jméno z poslední objednávky */
  customerName: string | null;
  /** koho přivedl (firma nebo jméno z objednávky nové kavárny) */
  newCustomer: string | null;
  /** polévek zdarma k dispozici (včetně této) */
  available: number;
};

/** Přivedená kavárna zaplatila první objednávku → doporučující má odměnu v košíku. */
export function customerReferralRewardEmail(info: ReferralRewardInfo, ctx: Context): RenderedEmail {
  const subject = `${subjectPrefix(ctx)}Děkujeme za doporučení – polévka 3 l zdarma k další objednávce`;
  const greeting = customerGreeting(info.customerName);
  const who = info.newCustomer ? `${info.newCustomer} u nás podle vašeho doporučení poprvé objednal(a) a zaplatil(a).` : "Kavárna, kterou jste nám doporučili, u nás poprvé objednala a zaplatila.";
  const reward = "Jako poděkování máte k další objednávce jednu polévku 3 l dle výběru zdarma. Vložte ji do košíku a s e-mailem, na který vám přišla tato zpráva, se odečte sama.";
  const total = info.available > 1 ? `Polévek zdarma k dispozici: ${info.available} – uplatníte je po jedné v každé objednávce.` : "";
  const shopUrl = `${ctx.baseUrl.replace(/\/$/, "")}/`;
  const contact = "S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.";
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 12px;">${escapeHtml(who)}</p>
<p style="margin:0 0 12px;"><strong>${escapeHtml(reward)}</strong></p>
${total ? `<p style="margin:0 0 12px;">${escapeHtml(total)}</p>` : ""}
<p style="margin:0 0 16px;"><a href="${escapeHtml(shopUrl)}" style="color:#A51C1C;font-weight:600;">Objednat na begina.cz</a></p>
<p style="margin:0;color:#404040;font-size:13px;">${escapeHtml(contact)}<br>Tým Begina · +420 774 199 975 · info@begina.cz · www.begina.cz</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${who}\n\n${reward}\n${total ? `${total}\n` : ""}\nObjednat: ${shopUrl}\n\n${contact}\nTým Begina · +420 774 199 975 · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

// ---------- zákazník: objednávka zrušena (storno v MojeBegina) ----------

/** Haléře → „379 Kč“ / „379,50 Kč“. */
function formatHalKc(hal: number): string {
  if (hal % 100 === 0) return formatKc(hal / 100);
  return `${new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(hal / 100)} Kč`;
}

/**
 * Potvrzení zrušení. Nezaplacená objednávka: „už nehraďte“. Zaplacená:
 * Begina se ozve a domluví se zákazníkem, jak s platbou naložit (jiný
 * produkt, nebo vrácení) — nic se nerozhoduje ani neslibuje automaticky.
 */
export function customerCancellationEmail(order: EmailOrder, ctx: Context & { heldHal: number }): RenderedEmail {
  const reference = orderReference(order);
  const held = ctx.heldHal > 0;
  const subject = `${subjectPrefix(ctx)}Objednávka ${reference} byla zrušena`;
  const intro = `Potvrzujeme, že vaše objednávka ${reference} byla zrušena.`;
  const payment = held
    ? `Platbu ${formatHalKc(ctx.heldHal)} za tuto objednávku jsme přijali. Ozveme se vám a domluvíme se, jak s platbou naložit — například jiný produkt, nebo vrácení peněz.`
    : "Objednávku už prosím nehraďte. Pokud jste platbu mezitím odeslali, odpovězte nám na tento e-mail a domluvíme se.";
  const details: [string, string][] = [
    ["Objednávka", reference],
    ["Stav", "Zrušená"],
    ["Částka objednávky", formatKc(order.totalKc)],
  ];
  const greeting = customerGreeting(order.contactName);
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 12px;">${escapeHtml(intro)}</p>
<p style="margin:0 0 16px;font-weight:600;">${escapeHtml(payment)}</p>
${detailsTable(details)}
<div style="height:16px"></div>
${itemsTable(order)}
<div style="height:16px"></div>
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n${payment}\n\n` +
    details.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${itemsText(order)}\n\nS dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

// ---------- zákazník: náhradní objednávka s převedenou platbou ----------

/**
 * Náhradní objednávka vytvořená v MojeBegina po domluvě se zákazníkem.
 * NIKDY nevyzývá k úhradě celé částky — peníze už máme: zaplaceno /
 * doplatek (platební údaje a QR jen na zbytek, VS nové objednávky) /
 * přeplatek, který vrátíme.
 */
export function customerReplacementEmail(
  order: EmailOrder,
  ctx: Context & {
    fromReference: string;
    receivedHal: number;
    transfer: TransferInfo | null;
    qrContentId: string | null;
    invoiceNumber?: string | null;
  }
): RenderedEmail {
  const reference = orderReference(order);
  const requiredHal = order.totalKc * 100;
  const remainingHal = requiredHal - ctx.receivedHal;
  const subject = `${subjectPrefix(ctx)}Náhradní objednávka ${reference} — použili jsme vaši platbu`;
  const intro =
    `Na základě naší domluvy jsme místo zrušené objednávky ${ctx.fromReference} vytvořili náhradní objednávku ${reference}. ` +
    `Použili jsme na ni vaši platbu ${formatHalKc(ctx.receivedHal)}.`;
  const state =
    remainingHal > 0
      ? `Zbývá doplatit ${formatHalKc(remainingHal)} — platební údaje najdete níže. Celou částku znovu neplaťte.`
      : remainingHal < 0
        ? `Objednávka je zaplacená. Přeplatek ${formatHalKc(-remainingHal)} vám vrátíme. Objednávku připravujeme.`
        : "Objednávka je zaplacená — nic dalšího nehraďte. Objednávku připravujeme.";
  const invoice = remainingHal <= 0 ? invoiceSentence(ctx.invoiceNumber) : "";
  const statusUrl = eshopAbsoluteUrl(ctx.baseUrl, orderStatusPath(order.id));
  const details: [string, string][] = [
    ["Náhradní objednávka", reference],
    ["Místo zrušené objednávky", ctx.fromReference],
    ["Cena náhradní objednávky", formatKc(order.totalKc)],
    ["Použitá platba", formatHalKc(ctx.receivedHal)],
    ["Doprava", deliveryText(order)],
    ["Doručení", deliveryAddressText(order)],
  ];
  const instructions =
    remainingHal > 0 ? paymentInstructions(order, ctx.transfer, ctx.qrContentId) : { html: "", text: "" };
  const greeting = customerGreeting(order.contactName);
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 12px;">${escapeHtml(intro)}</p>
<p style="margin:0 0 16px;font-weight:600;">${escapeHtml(state)}${invoice ? ` ${escapeHtml(invoice)}` : ""}</p>
${itemsTable(order)}
<div style="height:16px"></div>
${detailsTable(details)}
<div style="height:16px"></div>
${instructions.html}
<p style="margin:0 0 16px;">${button(statusUrl, "Stav objednávky")}</p>
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n${state}${invoice ? ` ${invoice}` : ""}\n\n${itemsText(order)}\n\n` +
    details.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${instructions.text}Stav objednávky: ${statusUrl}\n\nS dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

// ---------- odstoupení od smlouvy (online formulář) ----------

/** Potvrzení přijetí odstoupení spotřebiteli (§ 1830a OZ): obsah prohlášení, datum a čas odeslání. */
export function withdrawalAcknowledgementEmail(
  statement: WithdrawalStatement,
  ctx: Context & { returnAddress: string }
): RenderedEmail {
  const subject = `${subjectPrefix(ctx)}Potvrzení přijetí odstoupení od smlouvy`;
  const rows = statementLines(statement);
  const intro = `Potvrzujeme, že jsme ${formatSubmittedAt(statement.submittedAt)} přijali vaše odstoupení od kupní smlouvy. Níže je jeho obsah.`;
  const next =
    "Zboží nám prosím zašlete nebo předejte bez zbytečného odkladu, nejpozději do 14 dnů od odstoupení, na adresu: " +
    `${ctx.returnAddress}. Peníze vám vrátíme do 14 dnů od odstoupení stejným způsobem, jakým jste platili; ` +
    "nejsme povinni je vrátit dříve, než zboží obdržíme nebo než prokážete, že jste ho odeslali.";
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">Dobrý den,</p>
<p style="margin:0 0 16px;">${escapeHtml(intro)}</p>
${detailsTable(rows)}
<div style="height:16px"></div>
<p style="margin:0 0 16px;">${escapeHtml(next)}</p>
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `Dobrý den,\n\n${intro}\n\n` +
    rows.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${next}\n\nS dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}

/** Upozornění pro Beginu: přišlo odstoupení (a zda se podle čísla objednávky našla objednávka). */
export function withdrawalInternalEmail(
  statement: WithdrawalStatement,
  ctx: Context & { orderUrl: string | null }
): RenderedEmail {
  const subject = `${subjectPrefix(ctx)}Odstoupení od smlouvy — ${statement.contract}`;
  const rows = statementLines(statement);
  const found = ctx.orderUrl
    ? `Objednávka nalezena: ${ctx.orderUrl}`
    : "Objednávku se podle zadaných údajů nepodařilo automaticky dohledat — dohledejte ji prosím ručně.";
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">Zákazník odstoupil od smlouvy online formulářem. Potvrzení přijetí mu bylo odesláno.</p>
${detailsTable(rows)}
<div style="height:16px"></div>
<p style="margin:0;">${escapeHtml(found)}</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    "Zákazník odstoupil od smlouvy online formulářem. Potvrzení přijetí mu bylo odesláno.\n\n" +
    rows.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${found}\n`;
  return { subject, html, text };
}

// ---------- zákazník (Slovensko): objednávka připravená, objednejte si CoolBalík ----------

export type SkTransportEmailInfo = { grams: number | null };

// 5. 12. 2026 (Lucie): ne „dovezeme na depo“ – předání zajistíme my (vyzvednutí u nás, nebo odvoz na depo)
const SK_HANDOVER = "zajistíme my";
const SK_PICKUP_PHONE = "+420 774 199 975";
const COOLBALIK_SK_URL = "https://orders.coolbalik.cz/"; // objednávkový formulář CoolBalíku (odkaz z coolbalik.sk/kontakt, jednorázová přeprava)

function skWeightText(grams: number | null): string | null {
  if (grams === null || grams <= 0) return null;
  const kg = Math.ceil(grams / 500) / 2;
  const parcels = Math.max(1, Math.ceil(grams / 20_000));
  const weight = `cca ${kg.toLocaleString("cs-CZ")} kg`;
  return parcels > 1 ? `${weight} (${parcels} balíky, každý do 20 kg)` : weight;
}

export function customerSkTransportEmail(order: EmailOrder, ctx: Context & { skTransport: SkTransportEmailInfo }): RenderedEmail {
  const reference = orderReference(order);
  const weight = skWeightText(ctx.skTransport.grams);
  const subject = `${subjectPrefix(ctx)}Objednávka ${reference} je připravená – objednejte si prosím dopravu`;
  const intro = `Vaše objednávka ${reference} je připravená k odeslání.`;
  const how = "Na Slovensko posíláme jen chlazenou přepravou CoolBalík. Objednejte si ji prosím, předání zásilky CoolBalíku zajistíme my:";
  const details: [string, string][] = [
    ["Předání zásilky", SK_HANDOVER],
    ["Telefon Begina", SK_PICKUP_PHONE],
    ...(weight ? ([["Hmotnost zásilky", weight]] as [string, string][]) : []),
  ];
  const after = "Dopravu platíte přímo CoolBalíku. Až ji objednáte, odpovězte nám prosím na tento e-mail a napište den doručení. Předání zásilky CoolBalíku pak zajistíme včas.";
  const linkLabel = "Objednat přepravu u CoolBalíku";
  const greeting = customerGreeting(order.contactName);
  const html = layout(
    ctx,
    `<tr><td style="font-size:14px;color:#1A1A1A;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 12px;">${escapeHtml(intro)}</p>
<p style="margin:0 0 12px;">${escapeHtml(how)}</p>
${detailsTable(details)}
<div style="height:16px"></div>
<p style="margin:0 0 16px;">${button(COOLBALIK_SK_URL, linkLabel)}</p>
<p style="margin:0 0 16px;font-weight:600;">${escapeHtml(after)}</p>
${itemsTable(order)}
<div style="height:16px"></div>
<p style="margin:0;color:#404040;font-size:13px;">S dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.<br>Begina · info@begina.cz · www.begina.cz</p>
</td></tr>`
  );
  const text =
    testBannerText(ctx) +
    `${greeting}\n\n${intro}\n\n${how}\n\n` +
    details.map(([l, v]) => `${l}: ${v}`).join("\n") +
    `\n\n${linkLabel}: ${COOLBALIK_SK_URL}\n\n${after}\n\n${itemsText(order)}\n\nS dotazy nám stačí odpovědět na tento e-mail nebo zavolat na +420 774 199 975.\nBegina · info@begina.cz · www.begina.cz\n`;
  return { subject, html, text };
}
