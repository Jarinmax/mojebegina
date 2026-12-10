// ZÁPISNÍK BISTRA — příjem dokumentu od asistenta přes jednorázový odkaz (zapisnik_upload_link, Lucie 10. 12. 2026).
//   curl -sS -X POST --data-binary @soubor.pdf -H "Content-Type: application/pdf" "<upload_url>"
import { INVOICE_ISSUERS } from "@/lib/data/invoiceAuth";
import { jsonNoStore } from "@/lib/agent/http";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { storeNoteUpload } from "@/lib/bistro/notes";
import { checkZapisnikBytes, verifyZapisnikUploadLink, ZAPISNIK_UPLOAD_MAX_BYTES } from "@/lib/bistro/uploadLink";

export const maxDuration = 60;
const URL_ZAPISNIK = "https://moje.begina.cz/rizeni-firmy/bistro/zapisnik";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) return jsonNoStore({ ok: false, error: "Chybí token odkazu." }, 400);
  let secret: string;
  try {
    secret = uploadLinkSecret();
  } catch {
    return jsonNoStore({ ok: false, error: "Nahrávání do Zápisníku asistentem není na serveru nastavené." }, 503);
  }
  const verified = verifyZapisnikUploadLink(token, secret);
  if (!verified.ok) return jsonNoStore({ ok: false, error: verified.error }, 401);
  const c = verified.claims;
  if (INVOICE_ISSUERS.get(c.userId) !== c.systemRole) return jsonNoStore({ ok: false, error: "Do Zápisníku smí ukládat jen Jaroslav a Lucie." }, 403);
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > ZAPISNIK_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > ZAPISNIK_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const check = checkZapisnikBytes(c, bytes);
  if (!check.ok) return jsonNoStore({ ok: false, error: check.error }, 400);
  const r = await storeNoteUpload({ sha256: c.sha256, bytes, mimeType: c.mimeType, filename: c.filename, kind: c.kind, title: c.title, body: c.body, authorName: c.uploaderName });
  if (!r.ok) return jsonNoStore({ ok: false, error: r.error }, 400);
  return jsonNoStore({ ok: true, uploaded: !r.duplicate, duplicate: r.duplicate, note_id: r.noteId, url: URL_ZAPISNIK });
}
