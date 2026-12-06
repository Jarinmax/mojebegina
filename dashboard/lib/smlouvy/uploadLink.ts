// Smlouvy – nahrání naskenované smlouvy asistentem (Lucie 6. 12. 2026: „smlouvy o pronájmu
// movitých věcí od FILLETTE nahraj do MojeBegina a rozděl je podle přístroje“).
// Stejný princip jako lib/fotky-eshop/uploadShared.ts: podepsaný odkaz na 15 minut vázaný
// na údaje smlouvy, typ, velikost a SHA-256 souboru. Bez stavu v DB — jen HMAC.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SMLOUVY_UPLOAD_MINUTES = 15;
/** Vercel pustí do funkce tělo nejvýš ~4,5 MB. */
export const SMLOUVY_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export const SMLOUVY_UPLOAD_MIME: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export type SmlouvaUploadClaims = {
  userId: string;
  systemRole: string;
  uploaderName: string;
  folder: string;
  title: string;
  item: string | null;
  party: string | null;
  status: string;
  validFrom: string | null;
  validTo: string | null;
  payment: string | null;
  noticePeriod: string | null;
  note: string | null;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issuedAt: number;
};

function linkKey(secret: string): Buffer {
  return createHash("sha256").update(`mojebegina:smlouvy-upload-link:${secret}`).digest();
}

export function signSmlouvaUploadLink(claims: SmlouvaUploadClaims, secret: string): string {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const mac = createHmac("sha256", linkKey(secret)).update(body).digest("base64url");
  return `v1.${body}.${mac}`;
}

export function verifySmlouvaUploadLink(
  token: string,
  secret: string,
  now: number = Date.now()
): { ok: true; claims: SmlouvaUploadClaims } | { ok: false; error: string } {
  const invalid = { ok: false as const, error: "Odkaz pro nahrání smlouvy je neplatný — vyžádejte si nový (smlouvy_upload_link)." };
  const [version, body, mac, ...rest] = token.split(".");
  if (version !== "v1" || !body || !mac || rest.length > 0) return invalid;
  const good = createHmac("sha256", linkKey(secret)).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return invalid;
  let claims: SmlouvaUploadClaims;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SmlouvaUploadClaims;
  } catch {
    return invalid;
  }
  if (typeof claims.issuedAt !== "number" || !(now - claims.issuedAt >= 0 && now - claims.issuedAt <= SMLOUVY_UPLOAD_MINUTES * 60_000)) {
    return { ok: false, error: `Odkaz pro nahrání smlouvy je starší než ${SMLOUVY_UPLOAD_MINUTES} minut — vyžádejte si nový.` };
  }
  return { ok: true, claims };
}

export function checkSmlouvaBytes(claims: Pick<SmlouvaUploadClaims, "sizeBytes" | "sha256">, bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength !== claims.sizeBytes) return { ok: false, error: `Velikost souboru (${bytes.byteLength} B) nesedí s odkazem (${claims.sizeBytes} B).` };
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== claims.sha256) return { ok: false, error: "Otisk souboru (SHA-256) nesedí s odkazem — nahrajte stejný soubor." };
  return { ok: true };
}

/** Stejný soubor = stejné úložiště (unikátní index na storage_key zabrání dvojímu zápisu). */
export function storageKeyForSha(sha256: string, mimeType: string): string {
  const h = sha256.slice(0, 32);
  const uuid = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
  return `smlouvy/${uuid}.${SMLOUVY_UPLOAD_MIME[mimeType] ?? "pdf"}`;
}
