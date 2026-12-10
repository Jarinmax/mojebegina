// Zápisník bistra – nahrání dokumentu asistentem (Lucie 10. 12. 2026). Stejně
// jako Úřady: podepsaný odkaz na 15 minut vázaný na záznam, typ, velikost a SHA-256.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ZAPISNIK_UPLOAD_MINUTES = 15;
export const ZAPISNIK_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export const ZAPISNIK_UPLOAD_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type ZapisnikUploadClaims = {
  userId: string;
  systemRole: string;
  uploaderName: string;
  kind: string;
  title: string;
  body: string | null;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issuedAt: number;
};

const linkKey = (secret: string) => createHash("sha256").update(`mojebegina:zapisnik-upload-link:${secret}`).digest();

export function signZapisnikUploadLink(claims: ZapisnikUploadClaims, secret: string): string {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `v1.${body}.${createHmac("sha256", linkKey(secret)).update(body).digest("base64url")}`;
}

export function verifyZapisnikUploadLink(token: string, secret: string, now: number = Date.now()): { ok: true; claims: ZapisnikUploadClaims } | { ok: false; error: string } {
  const invalid = { ok: false as const, error: "Odkaz pro nahrání do Zápisníku je neplatný — vyžádejte si nový (zapisnik_upload_link)." };
  const [version, body, mac, ...rest] = token.split(".");
  if (version !== "v1" || !body || !mac || rest.length > 0) return invalid;
  const good = createHmac("sha256", linkKey(secret)).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return invalid;
  let claims: ZapisnikUploadClaims;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ZapisnikUploadClaims;
  } catch {
    return invalid;
  }
  if (typeof claims.issuedAt !== "number" || !(now - claims.issuedAt >= 0 && now - claims.issuedAt <= ZAPISNIK_UPLOAD_MINUTES * 60_000)) {
    return { ok: false, error: `Odkaz je starší než ${ZAPISNIK_UPLOAD_MINUTES} minut — vyžádejte si nový.` };
  }
  return { ok: true, claims };
}

export function checkZapisnikBytes(claims: Pick<ZapisnikUploadClaims, "sizeBytes" | "sha256">, bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength !== claims.sizeBytes) return { ok: false, error: `Velikost souboru (${bytes.byteLength} B) nesedí s odkazem (${claims.sizeBytes} B).` };
  if (createHash("sha256").update(bytes).digest("hex") !== claims.sha256) return { ok: false, error: "Otisk souboru (SHA-256) nesedí s odkazem." };
  return { ok: true };
}
