// E-maily zákazníkům z karty leadu a přes asistenta obchodníka (Lucie 11. 12. 2026):
//   • nikdy holé „Dobrý den,“ — vždy oslovení jménem („Dobrý den, pane Nováku,“),
//   • podpis se vzduchem jako ostatní e-maily z info@ (Lucie 10. 12. 2026):
//     2 řádky nad „S přátelským pozdravem“, jméno tučně, kontakty menší a šedé.
// Čisté funkce bez DB (vitest).
import { signatureHtml } from "@/lib/eshop/email/signature";

export const CLOSING = "S přátelským pozdravem";

const SIGNOFF_LINE_RE = /^(s pozdravem|s přátelským pozdravem|děkuji a přeji hezký den)\s*[,.!]?\s*$/i;
const BARE_GREETING_RE = /^\s*(dobrý den|dobrý večer|dobré odpoledne|dobré ráno|dobré dopoledne)\s*[,!.]?\s*$/i;

export const BARE_GREETING_ERROR =
  "Oslov zákazníka jménem („Dobrý den, pane Nováku,“ / „Dobrý den, paní Nováková,“) — holé „Dobrý den,“ se neposílá. Když jméno neznáš, doplň ho do pole „Koho oslovit“ nebo na kartu leadu.";

/** true = text začíná jen „Dobrý den,“ bez jména. */
export function hasBareGreeting(body: string): boolean {
  const first = body.replace(/\r\n/g, "\n").trim().split("\n")[0] ?? "";
  return BARE_GREETING_RE.test(first);
}

/** Nahradí holé „Dobrý den,“ na začátku daným oslovením (když nějaké je). */
export function applyGreeting(body: string, greeting: string | null): string {
  const clean = body.replace(/\r\n/g, "\n").trim();
  if (!greeting || !hasBareGreeting(clean)) return clean;
  const lines = clean.split("\n");
  lines[0] = greeting;
  return lines.join("\n");
}

/** „Dobrý den paní X,“ → „Dobrý den, paní X,“ (Lucie 11. 12. 2026: čárka po „Dobrý den“ a na konci). */
export function normalizeGreeting(body: string): string {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const i = lines.findIndex((l) => l.trim() !== "");
  if (i < 0) return body;
  const m = /^\s*dobrý den\s*,?\s+(pane|paní|pani)\s+(.+?)\s*[,!.]?\s*$/i.exec(lines[i]);
  if (!m) return lines.join("\n");
  const title = m[1].toLowerCase() === "pane" ? "pane" : "paní";
  lines[i] = `Dobrý den, ${title} ${m[2]},`;
  return lines.join("\n");
}

/** Sjednotí „S pozdravem“ na „S přátelským pozdravem“ (jako ostatní e-maily z info@). */
export function normalizeSignoff(body: string): string {
  return body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => (/^\s*s pozdravem\s*,?\s*$/i.test(l) ? CLOSING : l))
    .join("\n");
}

export type SplitEmail = { main: string; closing: string | null; name: string | null; contacts: string[] };

/** Oddělí text a podpis (poslední řádek s pozdravem + řádky pod ním). */
export function splitSignature(body: string): SplitEmail {
  const lines = body.replace(/\r\n/g, "\n").trim().split("\n");
  let idx = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (SIGNOFF_LINE_RE.test(lines[i].trim())) {
      idx = i;
      break;
    }
  }
  if (idx < 0) return { main: lines.join("\n"), closing: null, name: null, contacts: [] };
  const sig = lines.slice(idx + 1).map((l) => l.trim()).filter(Boolean);
  return { main: lines.slice(0, idx).join("\n").trim(), closing: lines[idx].trim(), name: sig[0] ?? null, contacts: sig.slice(1) };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linkify = (s: string) => s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');

/** HTML e-mailu: odstavce + podpis ve stylu ostatních e-mailů z info@. */
export function leadEmailHtml(body: string): string {
  const { main, closing, name, contacts } = splitSignature(body);
  const paras = main
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p) => `<p style="margin:0 0 12px">${linkify(esc(p)).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const sig = closing && name ? signatureHtml(name, contacts, closing) : "";
  return `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f1f1f">${paras}${sig}</div>`;
}

/** Textová verze: 2 prázdné řádky nad pozdravem. */
export function leadEmailText(body: string): string {
  const { main, closing, name, contacts } = splitSignature(body);
  if (!closing) return main;
  return `${main}\n\n\n${[closing, name, ...contacts].filter(Boolean).join("\n")}`;
}
