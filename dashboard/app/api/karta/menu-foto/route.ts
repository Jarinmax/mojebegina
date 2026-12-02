// Týdenní menu — kuchařka nahraje fotku menu ze své karty (multipart: token,
// menuId, photo). Fotka se uloží a z textu na ní vznikne návrh menu po dnech.
import { NextResponse } from "next/server";
import { addPhotoByHelper } from "@/lib/brigadnici/menu";
import { MAX_PHOTO_BYTES } from "@/lib/prace/jpeg";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // čtení fotky (2 volání AI) může trvat přes minutu

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Nepovolený požadavek." }, 403);
  if (Number(request.headers.get("content-length") ?? "0") > MAX_PHOTO_BYTES + 64 * 1024) return json({ error: "Fotka je moc velká (max. 4 MB)." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Neplatný požadavek." }, 400);
  }
  const photo = form.get("photo");
  if (!(photo instanceof File)) return json({ error: "Chybí fotka." }, 400);
  if (photo.size > MAX_PHOTO_BYTES) return json({ error: "Fotka je moc velká (max. 4 MB)." }, 413);
  try {
    const r = await addPhotoByHelper(String(form.get("token") ?? ""), String(form.get("menuId") ?? ""), new Uint8Array(await photo.arrayBuffer()));
    return r.ok ? json({ ok: true, added: r.added }) : json({ error: r.error }, 400);
  } catch (error) {
    console.error("Menu: nahrání fotky selhalo", error);
    return json({ error: "Fotku se nepodařilo uložit. Zkus to znovu." }, 500);
  }
}
