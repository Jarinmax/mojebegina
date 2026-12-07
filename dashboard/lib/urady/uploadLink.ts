// Úřady a dopisy – nahrání dopisu asistentem (Lucie 7. 12. 2026). Stejně jako
// smlouvy: podepsaný odkaz na 15 minut vázaný na údaje, typ, velikost a SHA-256.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const URADY_UPLOAD_MINUTES = 15;
export const URADY_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export const URADY_UPLOAD_MIME: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export type UradyUploadClaims = {
  userId: string;
  systemRole: string;
  uploaderName: string;
  fields: Record<string, string | null>;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issuedAt: number;
};

const linkKey = (secret: string) => createHash("sha256").update(`mojebegina:urady-upload-link:${secret}`).digest();

export function signUradyUploadLink(claims: UradyUploadClaims, secret: string): string {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `v1.${body}.${createHmac("sha256", linkKey(secret)).update(body).digest("base64url")}`;
}

export function verifyUradyUploadLink(token: string, secret: string, now: number = Date.now()): { ok: true; claims: UradyUploadClaims } | { ok: false; error: string } {
  const invalid = { ok: false as const, error: "Odkaz pro nahrání dopisu je neplatný — vyžádejte si nový (urady_upload_link)." };
  const [version, body, mac, ...rest] = token.split(".");
  if (version !== "v1" || !body || !mac || rest.length > 0) return invalid;
  const good = createHmac("sha256", linkKey(secret)).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return invalid;
  let claims: UradyUploadClaims;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as UradyUploadClaims;
  } catch {
    return invalid;
  }
  if (typeof claims.issuedAt !== "number" || !(now - claims.issuedAt >= 0 && now - claims.issuedAt <= URADY_UPLOAD_MINUTES * 60_000)) {
    return { ok: false, error: `Odkaz je starší než ${URADY_UPLOAD_MINUTES} minut — vyžádejte si nový.` };
  }
  return { ok: true, claims };
}

export function checkUradyBytes(claims: Pick<UradyUploadClaims, "sizeBytes" | "sha256">, bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength !== claims.sizeBytes) return { ok: false, error: `Velikost souboru (${bytes.byteLength} B) nesedí s odkazem (${claims.sizeBytes} B).` };
  if (createHash("sha256").update(bytes).digest("hex") !== claims.sha256) return { ok: false, error: "Otisk souboru (SHA-256) nesedí s odkazem." };
  return { ok: true };
}

/** Stejný soubor = stejné úložiště (unikátní index zabrání dvojímu zápisu). Tvar odpovídá LETTER_PATH. */
export function uradyStorageKey(sha256: string, mimeType: string): string {
  const h = sha256.slice(0, 32);
  return `urady/${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}.${URADY_UPLOAD_MIME[mimeType] ?? "pdf"}`;
}
