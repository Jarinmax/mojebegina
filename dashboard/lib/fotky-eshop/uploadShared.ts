// Fotky na e-shop — nahrávání asistentem (Lucie 5. 12. 2026: „ať můžou fotky a loga
// ukládat všechna vlákna samy“). Čistá logika bez DB: složky, názvy, podpis odkazu.
// Stejný princip jako lib/doklady/uploadLink.ts: podepsaný odkaz na 15 minut vázaný
// na složku, název, typ, velikost a SHA-256 souboru. Bez stavu v DB — jen HMAC.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { fotkyFolderKeys } from "./structure";

export const FOTKY_UPLOAD_MINUTES = 15;
/** Vercel pustí do funkce tělo nejvýš ~4,5 MB. */
export const FOTKY_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;

export const FOTKY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
};

export function fotkyUploadFolders(): string[] {
  return fotkyFolderKeys();
}

/** Bezpečný název souboru: malá písmena bez diakritiky, pomlčky, přípona podle typu. */
export function safeMediaFilename(raw: string, mimeType: string): string | null {
  const ext = FOTKY_MIME[mimeType];
  if (!ext) return null;
  const base = raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (!base) return null;
  return `${base}.${ext === "jpg" && /\.jpeg$/i.test(raw) ? "jpg" : ext}`;
}

export type FotkyUploadClaims = {
  userId: string;
  systemRole: string;
  uploaderName: string;
  groupKey: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issuedAt: number;
};

function linkKey(secret: string): Buffer {
  return createHash("sha256").update(`mojebegina:fotky-upload-link:${secret}`).digest();
}

export function signFotkyUploadLink(claims: FotkyUploadClaims, secret: string): string {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const mac = createHmac("sha256", linkKey(secret)).update(body).digest("base64url");
  return `v1.${body}.${mac}`;
}

export function verifyFotkyUploadLink(
  token: string,
  secret: string,
  now: number = Date.now()
): { ok: true; claims: FotkyUploadClaims } | { ok: false; error: string } {
  const invalid = { ok: false as const, error: "Odkaz pro nahrání fotky je neplatný — vyžádejte si nový (fotky_upload_link)." };
  const [version, body, mac, ...rest] = token.split(".");
  if (version !== "v1" || !body || !mac || rest.length > 0) return invalid;
  const good = createHmac("sha256", linkKey(secret)).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return invalid;
  let claims: FotkyUploadClaims;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as FotkyUploadClaims;
  } catch {
    return invalid;
  }
  if (typeof claims.issuedAt !== "number" || !(now - claims.issuedAt >= 0 && now - claims.issuedAt <= FOTKY_UPLOAD_MINUTES * 60_000)) {
    return { ok: false, error: `Odkaz pro nahrání fotky je starší než ${FOTKY_UPLOAD_MINUTES} minut — vyžádejte si nový.` };
  }
  return { ok: true, claims };
}

export function checkFotkyBytes(claims: Pick<FotkyUploadClaims, "sizeBytes" | "sha256">, bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength !== claims.sizeBytes) {
    return { ok: false, error: `Velikost souboru (${bytes.byteLength} B) nesedí s odkazem (${claims.sizeBytes} B).` };
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== claims.sha256) return { ok: false, error: "Otisk souboru (SHA-256) nesedí s odkazem — nahrajte stejný soubor." };
  return { ok: true };
}
