// Přihlášení zákazníků na begina.cz (Lucie 8. 12. 2026) – čistá logika bez DB.
// Kód e-mailem (6 číslic, 15 min, 5 pokusů), přihlášení zapamatované na rok
// (prodlužuje se s návštěvou). V DB jen sha256 otisk kódu i přihlášení.
import { createHash, randomBytes, randomInt } from "node:crypto";

export const ACCOUNT_COOKIE = "begina_ucet";
export const SESSION_DAYS = 365;
export const CODE_MINUTES = 15;
export const CODE_MAX_ATTEMPTS = 5;
/** kolik kódů smí jeden e-mail dostat za hodinu */
export const CODES_PER_HOUR = 5;

const EMAIL_RE = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]{2,}$/;

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

/** „4 8 2-173“ → „482173“; null když to není 6 číslic */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}

export function newLoginCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** otisk kódu svázaný s e-mailem (stejný kód pro jiný e-mail neplatí) */
export function codeHash(email: string, code: string): string {
  return sha256(`${email}:${code}`);
}

export function loginCodeEmail(code: string): { subject: string; text: string; html: string } {
  const subject = `Váš přihlašovací kód: ${code}`;
  const text = [
    "Dobrý den,",
    "",
    `váš kód pro přihlášení na begina.cz je: ${code}`,
    "",
    `Platí ${CODE_MINUTES} minut. Pokud jste o přihlášení nežádali, e-mail klidně smažte.`,
    "",
    "tým Begina",
    "+420 774 199 975",
    "info@begina.cz",
    "www.begina.cz",
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#2A2622;line-height:1.5">
<p>Dobrý den,</p>
<p>váš kód pro přihlášení na begina.cz je:</p>
<p style="font-size:30px;font-weight:bold;letter-spacing:6px;margin:12px 0">${code}</p>
<p>Platí ${CODE_MINUTES} minut. Pokud jste o přihlášení nežádali, e-mail klidně smažte.</p>
<p style="color:#6b6460">tým Begina<br>+420 774 199 975<br>info@begina.cz<br>www.begina.cz</p>
</div>`;
  return { subject, text, html };
}

/** „Skrýšov 11, 257 56 Křečovice“ → ulice, PSČ, město */
export function parseAddress(text: string): { street: string; zip: string; city: string } {
  const i = text.lastIndexOf(",");
  if (i < 0) return { street: text.trim(), zip: "", city: "" };
  const rest = text.slice(i + 1).trim();
  const m = /^(\d{3}\s?\d{2})\s+(.+)$/.exec(rest);
  return { street: text.slice(0, i).trim(), zip: m?.[1] ?? "", city: m?.[2] ?? rest };
}


/** Stav objednávky pro zákazníka (Můj účet). */
export function orderStatusLabel(payment: string, fulfillment: string): { label: string; tone: "ok" | "wait" | "off" } {
  if (fulfillment === "cancelled") return { label: "Zrušeno", tone: "off" };
  if (fulfillment === "delivered") return { label: "Doručeno", tone: "ok" };
  if (fulfillment === "handed_to_carrier" || fulfillment === "shipped") return { label: "Na cestě", tone: "wait" };
  if (payment !== "paid") return { label: "Čeká na platbu", tone: "wait" };
  return { label: "Připravujeme", tone: "wait" };
}
