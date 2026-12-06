// SMLOUVY — příjem naskenované smlouvy od asistenta přes jednorázový odkaz
// (nástroj smlouvy_upload_link, Lucie 6. 12. 2026).
//   curl -sS -X POST --data-binary @smlouva.pdf -H "Content-Type: application/pdf" "<upload_url>"
// Oprávnění se ověřilo při vydání odkazu (Jaroslav/Lucie); tady znovu podpis,
// platnost, že vydavatel je pořád Jaroslav/Lucie, a že tělo je přesně ten soubor.
import { INVOICE_ISSUERS } from "@/lib/data/invoiceAuth";
import { jsonNoStore } from "@/lib/agent/http";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { storeContractUpload } from "@/lib/smlouvy/contracts";
import { checkSmlouvaBytes, SMLOUVY_UPLOAD_MAX_BYTES, storageKeyForSha, verifySmlouvaUploadLink } from "@/lib/smlouvy/uploadLink";

export const maxDuration = 60;

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) return jsonNoStore({ ok: false, error: "Chybí token odkazu." }, 400);
  let secret: string;
  try {
    secret = uploadLinkSecret();
  } catch {
    return jsonNoStore({ ok: false, error: "Nahrávání smluv asistentem není na serveru nastavené." }, 503);
  }
  const verified = verifySmlouvaUploadLink(token, secret);
  if (!verified.ok) return jsonNoStore({ ok: false, error: verified.error }, 401);
  const c = verified.claims;
  if (INVOICE_ISSUERS.get(c.userId) !== c.systemRole) return jsonNoStore({ ok: false, error: "Smlouvy smí nahrávat jen Jaroslav a Lucie." }, 403);
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > SMLOUVY_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > SMLOUVY_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const check = checkSmlouvaBytes(c, bytes);
  if (!check.ok) return jsonNoStore({ ok: false, error: check.error }, 400);
  const r = await storeContractUpload({
    storageKey: storageKeyForSha(c.sha256, c.mimeType),
    bytes,
    mimeType: c.mimeType,
    filename: c.filename,
    folder: c.folder,
    title: c.title,
    item: c.item,
    party: c.party,
    status: c.status,
    validFrom: c.validFrom,
    validTo: c.validTo,
    payment: c.payment,
    noticePeriod: c.noticePeriod,
    note: c.note,
    createdByName: c.uploaderName,
  });
  if (!r.ok) return jsonNoStore({ ok: false, error: r.error }, 400);
  return jsonNoStore({ ok: true, uploaded: !r.duplicate, duplicate: r.duplicate, id: r.id, title: c.title, url: "https://moje.begina.cz/rizeni-firmy/smlouvy" });
}
