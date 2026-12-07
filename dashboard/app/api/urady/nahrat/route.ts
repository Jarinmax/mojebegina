// ÚŘADY A DOPISY — příjem dopisu od asistenta přes jednorázový odkaz (urady_upload_link, Lucie 7. 12. 2026).
//   curl -sS -X POST --data-binary @dopis.pdf -H "Content-Type: application/pdf" "<upload_url>"
import { INVOICE_ISSUERS } from "@/lib/data/invoiceAuth";
import { jsonNoStore } from "@/lib/agent/http";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { storeLetterUpload } from "@/lib/urady/letters";
import { checkUradyBytes, URADY_UPLOAD_MAX_BYTES, uradyStorageKey, verifyUradyUploadLink } from "@/lib/urady/uploadLink";

export const maxDuration = 60;

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) return jsonNoStore({ ok: false, error: "Chybí token odkazu." }, 400);
  let secret: string;
  try {
    secret = uploadLinkSecret();
  } catch {
    return jsonNoStore({ ok: false, error: "Nahrávání dopisů asistentem není na serveru nastavené." }, 503);
  }
  const verified = verifyUradyUploadLink(token, secret);
  if (!verified.ok) return jsonNoStore({ ok: false, error: verified.error }, 401);
  const c = verified.claims;
  if (INVOICE_ISSUERS.get(c.userId) !== c.systemRole) return jsonNoStore({ ok: false, error: "Dopisy smí nahrávat jen Jaroslav a Lucie." }, 403);
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > URADY_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > URADY_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const check = checkUradyBytes(c, bytes);
  if (!check.ok) return jsonNoStore({ ok: false, error: check.error }, 400);
  const r = await storeLetterUpload({ storageKey: uradyStorageKey(c.sha256, c.mimeType), bytes, mimeType: c.mimeType, filename: c.filename, fields: c.fields, createdByName: c.uploaderName });
  if (!r.ok) return jsonNoStore({ ok: false, error: r.error }, 400);
  return jsonNoStore({ ok: true, uploaded: !r.duplicate, duplicate: r.duplicate, id: r.id, url: "https://moje.begina.cz/rizeni-firmy/urady" });
}
