// Opuštěný košík (Lucie 30. 11. 2026): když stávající zákazník napíše e-mail
// do pokladny a objednávku nedokončí, pošleme mu jednou po 24 hodinách
// připomínku s odkazem, který košík obnoví. Novým zákazníkům nic — bez
// souhlasu by to bylo nevyžádané obchodní sdělení (zákon č. 480/2004 Sb.).
// Čisté funkce bez I/O (šablona e-mailu, odkazy, kontrola řádků).
import { createHmac, timingSafeEqual } from "node:crypto";
import { customerGreeting } from "./email/greeting";
import { OPERATOR } from "./operator";
import { signatureRow } from "@/lib/eshop/email/signature";

/** Zákazníkům se nic neposílá, dokud Lucie neschválí text (náhled jde na info@). */
export const ABANDONED_CART_EMAILS_ENABLED = true;
export const ABANDONED_CART_REMIND_AFTER_HOURS = 24;
/** Starší rozpracované košíky už nepřipomínáme. */
export const ABANDONED_CART_MAX_AGE_HOURS = 72;
export const ABANDONED_CART_MAX_LINES = 50;

export type DraftLine = { sku: string; quantity: number };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeDraftEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

/** Jen platné řádky {sku, quantity}; nic jiného z prohlížeče neukládáme. */
export function cleanDraftLines(raw: unknown): DraftLine[] {
  if (!Array.isArray(raw)) return [];
  const lines: DraftLine[] = [];
  for (const item of raw.slice(0, ABANDONED_CART_MAX_LINES)) {
    if (!item || typeof item !== "object") continue;
    const { sku, quantity } = item as { sku?: unknown; quantity?: unknown };
    if (typeof sku !== "string" || !/^[a-z0-9-]{1,80}$/i.test(sku)) continue;
    const qty = typeof quantity === "number" ? Math.floor(quantity) : NaN;
    if (!Number.isFinite(qty) || qty < 1 || qty > 99) continue;
    lines.push({ sku, quantity: qty });
  }
  return lines;
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(`c|${value}`).digest("base64url").slice(0, 32);
}

/** Odkaz na obnovení košíku (id rozpracovaného košíku, podepsané). */
export function restoreToken(draftId: string, secret: string): string {
  return `${Buffer.from(draftId).toString("base64url")}.${sign(draftId, secret)}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function draftIdFromRestoreToken(token: string, secret: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = Buffer.from(token.slice(0, dot), "base64url").toString("utf8");
  if (!UUID.test(value)) return null;
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(value, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return value;
}

// ── E-mail ─────────────────────────────────────────────────────────────────

export const ABANDONED_CART_SUBJECT = "Váš košík na begina.cz na vás počká";
export const ABANDONED_CART_INTRO = "vypadá to, že jste objednávku na begina.cz nedokončili. Košík jsme vám uložili:";
export const ABANDONED_CART_BUTTON = "Dokončit objednávku";
export const ABANDONED_CART_HELP = "Kdyby se něco nedařilo, stačí odpovědět na tento e-mail.";
export const ABANDONED_CART_SIGNATURE = ["S přátelským pozdravem", "tým Begina", "+420 774 199 975 · info@begina.cz · www.begina.cz"] as const;
export const ABANDONED_CART_LEGAL = `Obchodní sdělení. Odesílatel: ${OPERATOR.name} – Begina, ${OPERATOR.address}, IČO ${OPERATOR.ico}. Tento e-mail jste dostali, protože u nás nakupujete.`;

export type AbandonedCartItem = { name: string; quantity: number };
export type AbandonedCartEmailInput = { customerName: string | null; items: AbandonedCartItem[]; restoreUrl: string; optoutUrl: string; test?: boolean };

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function abandonedCartEmail(input: AbandonedCartEmailInput): { subject: string; html: string; text: string } {
  const greeting = customerGreeting(input.customerName);
  const items = input.items.map((item) => `${item.name}, ${item.quantity}×`);
  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const p = (content: string) => `<tr><td style="font-size:15px;line-height:22px;color:#1A1A1A;padding-bottom:14px;">${content}</td></tr>`;
  const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F7F7;${font}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F7F7;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:12px;padding:24px;${font}">
<tr><td style="font-size:20px;font-weight:700;letter-spacing:0.5px;color:#000000;padding-bottom:16px;">BEGINA.CZ</td></tr>
${p(escapeHtml(greeting))}
${p(escapeHtml(ABANDONED_CART_INTRO))}
${p(items.map((item) => `• ${escapeHtml(item)}`).join("<br>"))}
<tr><td style="padding:4px 0 18px;"><a href="${escapeHtml(input.restoreUrl)}" style="display:inline-block;background:#000000;color:#FFFFFF;text-decoration:none;padding:12px 18px;border-radius:8px;font-size:15px;font-weight:600;">${escapeHtml(ABANDONED_CART_BUTTON)}</a></td></tr>
${p(escapeHtml(ABANDONED_CART_HELP))}
${signatureRow(ABANDONED_CART_SIGNATURE[1], ABANDONED_CART_SIGNATURE.slice(2))}
<tr><td style="font-size:12px;line-height:18px;color:#737373;border-top:1px solid #EDEDED;padding-top:14px;">${escapeHtml(ABANDONED_CART_LEGAL)} Nechcete podobné e-maily dostávat? <a href="${escapeHtml(input.optoutUrl)}" style="color:#737373;">Odhlásit se</a>.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    greeting,
    "",
    ABANDONED_CART_INTRO,
    ...items.map((item) => `• ${item}`),
    "",
    `${ABANDONED_CART_BUTTON}: ${input.restoreUrl}`,
    "",
    ABANDONED_CART_HELP,
    "",
    ...ABANDONED_CART_SIGNATURE,
    "",
    `${ABANDONED_CART_LEGAL} Odhlášení z podobných e-mailů: ${input.optoutUrl}`,
  ].join("\n");
  return { subject: `${input.test ? "[TEST] " : ""}${ABANDONED_CART_SUBJECT}`, html, text };
}
