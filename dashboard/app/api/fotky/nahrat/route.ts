// FOTKY NA E-SHOP — příjem souboru od asistentu přes jednorázový odkaz
// (nástroj fotky_upload_link, Lucie 5. 12. 2026).
//   curl -sS -X POST --data-binary @logo.png -H "Content-Type: image/png" "<upload_url>"
// Oprávnění se ověřilo při vydání odkazu (Jaroslav/Lucie); tady znovu podpis,
// platnost, že vydavatel je pořád Jaroslav/Lucie, a že tělo je přesně ten soubor.
import { INVOICE_ISSUERS } from "@/lib/data/invoiceAuth";
import { jsonNoStore } from "@/lib/agent/http";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { checkFotkyBytes, FOTKY_UPLOAD_MAX_BYTES, verifyFotkyUploadLink } from "@/lib/fotky-eshop/uploadShared";
import { storeMediaUpload } from "@/lib/fotky-eshop/uploads";

export const maxDuration = 60;

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) return jsonNoStore({ ok: false, error: "Chybí token odkazu." }, 400);
  let secret: string;
  try {
    secret = uploadLinkSecret();
  } catch {
    return jsonNoStore({ ok: false, error: "Nahrávání fotek asistentem není na serveru nastavené." }, 503);
  }
  const verified = verifyFotkyUploadLink(token, secret);
  if (!verified.ok) return jsonNoStore({ ok: false, error: verified.error }, 401);
  const claims = verified.claims;
  if (INVOICE_ISSUERS.get(claims.userId) !== claims.systemRole) {
    return jsonNoStore({ ok: false, error: "Fotky smí nahrávat jen Jaroslav a Lucie." }, 403);
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > FOTKY_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > FOTKY_UPLOAD_MAX_BYTES) return jsonNoStore({ ok: false, error: "Soubor je větší než 4 MB." }, 413);
  const check = checkFotkyBytes(claims, bytes);
  if (!check.ok) return jsonNoStore({ ok: false, error: check.error }, 400);
  const result = await storeMediaUpload({
    userId: claims.userId,
    uploaderName: claims.uploaderName,
    groupKey: claims.groupKey,
    filename: claims.filename,
    mimeType: claims.mimeType,
    sha256: claims.sha256,
    bytes,
  });
  if (!result.ok) return jsonNoStore({ ok: false, error: result.error }, 400);
  return jsonNoStore({
    ok: true,
    uploaded: !result.duplicate,
    duplicate: result.duplicate,
    replacedOlderVersions: result.replaced,
    id: result.id,
    folder: claims.groupKey,
    filename: claims.filename,
    url: "https://moje.begina.cz/rizeni-firmy/fotky-eshop",
  });
}
