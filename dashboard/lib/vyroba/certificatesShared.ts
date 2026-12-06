// Certifikáty a specifikace surovin (Lucie 6. 12. 2026) – čistá logika bez DB:
// seskupení podle druhu suroviny a suroviny, podpis odkazu pro nahrání asistentem.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type IngredientCertificate = {
  id: string;
  category: string;
  item: string;
  supplier: string | null;
  title: string;
  batch: string | null;
  bestBefore: string | null;
  note: string | null;
  fileUrl: string;
  archived: boolean;
};

/** Druh suroviny → surovina → dokumenty (nejnovější nahoře). Abecedně, česky. */
export function groupCertificates<T extends Pick<IngredientCertificate, "category" | "item">>(rows: T[]): { category: string; items: { item: string; docs: T[] }[] }[] {
  const cats = new Map<string, Map<string, T[]>>();
  for (const r of rows) {
    const c = cats.get(r.category) ?? new Map<string, T[]>();
    c.set(r.item, [...(c.get(r.item) ?? []), r]);
    cats.set(r.category, c);
  }
  const cs = (a: string, b: string) => a.localeCompare(b, "cs");
  return [...cats.entries()]
    .sort(([a], [b]) => cs(a, b))
    .map(([category, items]) => ({ category, items: [...items.entries()].sort(([a], [b]) => cs(a, b)).map(([item, docs]) => ({ item, docs })) }));
}

/** Dní do konce trvanlivosti (záporné = prošlé). */
export function daysLeft(bestBefore: string | null, todayIso: string): number | null {
  if (!bestBefore) return null;
  return Math.round((Date.parse(bestBefore) - Date.parse(todayIso)) / 86_400_000);
}

export const CERT_UPLOAD_MINUTES = 15;
export const CERT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export const CERT_MIME: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export type CertUploadClaims = {
  userId: string;
  systemRole: string;
  uploaderName: string;
  category: string;
  item: string;
  supplier: string | null;
  title: string;
  batch: string | null;
  bestBefore: string | null;
  note: string | null;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issuedAt: number;
};

function linkKey(secret: string): Buffer {
  return createHash("sha256").update(`mojebegina:certifikaty-upload-link:${secret}`).digest();
}

export function signCertUploadLink(claims: CertUploadClaims, secret: string): string {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `v1.${body}.${createHmac("sha256", linkKey(secret)).update(body).digest("base64url")}`;
}

export function verifyCertUploadLink(token: string, secret: string, now: number = Date.now()): { ok: true; claims: CertUploadClaims } | { ok: false; error: string } {
  const invalid = { ok: false as const, error: "Odkaz pro nahrání certifikátu je neplatný — vyžádejte si nový (certifikaty_upload_link)." };
  const [version, body, mac, ...rest] = token.split(".");
  if (version !== "v1" || !body || !mac || rest.length > 0) return invalid;
  const good = createHmac("sha256", linkKey(secret)).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return invalid;
  let claims: CertUploadClaims;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CertUploadClaims;
  } catch {
    return invalid;
  }
  if (typeof claims.issuedAt !== "number" || !(now - claims.issuedAt >= 0 && now - claims.issuedAt <= CERT_UPLOAD_MINUTES * 60_000)) {
    return { ok: false, error: `Odkaz je starší než ${CERT_UPLOAD_MINUTES} minut — vyžádejte si nový.` };
  }
  return { ok: true, claims };
}

export function checkCertBytes(claims: Pick<CertUploadClaims, "sizeBytes" | "sha256">, bytes: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength !== claims.sizeBytes) return { ok: false, error: `Velikost souboru (${bytes.byteLength} B) nesedí s odkazem (${claims.sizeBytes} B).` };
  if (createHash("sha256").update(bytes).digest("hex") !== claims.sha256) return { ok: false, error: "Otisk souboru (SHA-256) nesedí s odkazem." };
  return { ok: true };
}

export function certStorageKey(sha256: string, mimeType: string): string {
  return `certifikaty/${sha256.slice(0, 40)}.${CERT_MIME[mimeType] ?? "pdf"}`;
}
