// Kontrola telefonu a e-mailu v pokladně (Lucie 5. 12. 2026): s „888“ nebo
// překlepem v e-mailu se nám ani dopravce nemůžeme zákazníkovi ozvat.
// Sdílí klient (krok 1 pokladny) i server (validateCheckoutInput).

export type PhoneCheck = { ok: true; normalized: string } | { ok: false; error: string };

export const PHONE_HINT = "Zadejte telefon, na kterém vás zastihne dopravce, např. 777 123 456.";

function fakeDigits(nine: string): boolean {
  if (/^(\d)\1{8}$/.test(nine)) return true; // 888 888 888
  return nine === "123456789" || nine === "987654321";
}

/** Česká (9 číslic, volitelně +420/00420) nebo slovenská (+421) čísla; jiné země jen s předvolbou „+“. */
export function checkPhone(raw: string): PhoneCheck {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: PHONE_HINT };
  if (!/^[+0-9 ()\-/.]+$/.test(trimmed)) return { ok: false, error: PHONE_HINT };
  let digits = trimmed.replace(/\D/g, "");
  const plus = trimmed.startsWith("+");
  if (!plus && digits.startsWith("00")) digits = digits.slice(2);
  const hasIntl = plus || trimmed.replace(/\s/g, "").startsWith("00");

  let country: "420" | "421" | null = null;
  let national = digits;
  if (hasIntl) {
    if (digits.startsWith("420")) country = "420";
    else if (digits.startsWith("421")) country = "421";
    if (country) national = digits.slice(3);
  } else {
    country = "420";
  }

  if (country === "420") {
    if (!/^[2-79]\d{8}$/.test(national) || fakeDigits(national)) return { ok: false, error: PHONE_HINT };
    return { ok: true, normalized: `+420 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}` };
  }
  if (country === "421") {
    if (national.startsWith("0")) national = national.slice(1);
    if (!/^[2-59]\d{7,8}$/.test(national) || fakeDigits(national.padStart(9, national[0]))) {
      return { ok: false, error: PHONE_HINT };
    }
    return { ok: true, normalized: `+421 ${national}` };
  }
  // Jiná země: E.164 (8–15 číslic včetně předvolby).
  if (digits.length < 8 || digits.length > 15 || /^(\d)\1+$/.test(digits)) return { ok: false, error: PHONE_HINT };
  return { ok: true, normalized: `+${digits}` };
}

export const EMAIL_ERROR = "Zadejte platný e-mail, např. jana.novakova@seznam.cz.";
const EMAIL_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

export function checkEmail(raw: string): { ok: true } | { ok: false; error: string } {
  const email = raw.trim();
  if (!EMAIL_PATTERN.test(email) || email.includes("..") || email.split("@")[0].startsWith(".") || email.split("@")[0].endsWith(".")) {
    return { ok: false, error: EMAIL_ERROR };
  }
  return { ok: true };
}

// Nejčastější domény českých a slovenských zákazníků.
const KNOWN_DOMAINS = [
  "seznam.cz", "email.cz", "post.cz", "centrum.cz", "atlas.cz", "volny.cz", "tiscali.cz", "quick.cz",
  "gmail.com", "icloud.com", "outlook.com", "hotmail.com", "yahoo.com", "outlook.cz", "azet.sk", "zoznam.sk", "centrum.sk",
];

// Skutečné domény podobné těm výše – nikdy je „neopravovat“.
const OTHER_REAL_DOMAINS = ["email.com", "mail.com", "gmx.com", "gmx.de", "gmx.net", "me.com", "live.com", "msn.com", "yahoo.cz", "proton.me", "protonmail.com", "begina.cz"];

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Překlep v doméně („gmial.com“, „seznam.cy“) → navržená celá adresa, jinak null. */
export function suggestEmail(raw: string): string | null {
  const email = raw.trim();
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain || KNOWN_DOMAINS.includes(domain) || OTHER_REAL_DOMAINS.includes(domain)) return null;
  let best: string | null = null;
  let bestD = Infinity;
  for (const known of KNOWN_DOMAINS) {
    const dd = distance(domain, known);
    if (dd < bestD) { bestD = dd; best = known; }
  }
  if (best && bestD > 0 && bestD <= 2) return `${local}@${best}`;
  return null;
}
