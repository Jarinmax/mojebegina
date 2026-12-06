// CERTIFIKÁTY — příjem dokumentu od asistenta přes jednorázový odkaz
// (nástroj certifikaty_upload_link, Lucie 6. 12. 2026).
//   curl -sS -X POST --data-binary @coa.pdf -H "Content-Type: application/pdf" "<upload_url>"
import { INVOICE_ISSUERS } from "@/lib/data/invoiceAuth";
import { jsonNoStore } from "@/lib/agent/http";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { storeCertificate } from "@/lib/vyroba/certificates";
import { CERT_UPLOAD_MAX_BYTES, certStorageKey, checkCertBytes, verifyCertUploadLink } from "@/lib/vyroba/certificatesShared";

export const maxDuration = 60;

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) return jsonNoStore({ ok: false, error: "Chybí token odkazu." }, 400);
  let secret: string;
  try {
    secret = uploadLinkSecret();
  } catch {
    return jsonNoStore({ ok: false, error: "Nahrávání asistentem není na serveru nastavené." }, 503);
  }
  const v = verifyCertUploadLink(token, secret);
  if (!v.ok) return jsonNoStore({ ok: false, error: v.error }, 401);
  const c = v.claims;
  if (INVOICE_ISSUERS.get(c.userId) !== c.systemRole) return jsonNoStore({ ok: false, error: "Certifikáty smí nahrávat jen Jaroslav a Lucie." }, 403);
  if (Number(request.headers.get("content-length") ?? "0") > CERT_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > CERT_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const check = checkCertBytes(c, bytes);
  if (!check.ok) return jsonNoStore({ ok: false, error: check.error }, 400);
  const r = await storeCertificate({
    storageKey: certStorageKey(c.sha256, c.mimeType),
    bytes,
    mimeType: c.mimeType,
    filename: c.filename,
    category: c.category,
    item: c.item,
    supplier: c.supplier,
    title: c.title,
    batch: c.batch,
    bestBefore: c.bestBefore,
    note: c.note,
    createdByName: c.uploaderName,
  });
  if (!r.ok) return jsonNoStore({ ok: false, error: r.error }, 400);
  return jsonNoStore({ ok: true, uploaded: !r.duplicate, duplicate: r.duplicate, id: r.id, item: c.item, url: "https://moje.begina.cz/rizeni-firmy/vyroba/certifikaty" });
}
