// Brigádníci — nahrání fotky k úkolu z osobní karty (multipart: token,
// taskId, photo). Oprávnění = platný osobní odkaz brigádníka a úkol, který
// patří jemu. Fotku čistí a ukládá datová vrstva (completeWithPhoto).
import { NextResponse } from "next/server";
import { completeWithPhoto } from "@/lib/brigadnici/server";
import { MAX_PHOTO_BYTES } from "@/lib/prace/jpeg";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

function isSameOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Nepovolený požadavek." }, 403);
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
    const r = await completeWithPhoto(String(form.get("token") ?? ""), String(form.get("taskId") ?? ""), new Uint8Array(await photo.arrayBuffer()));
    return r.ok ? json({ ok: true }) : json({ error: r.error }, 400);
  } catch (error) {
    console.error("Brigádníci: nahrání fotky selhalo", error);
    return json({ error: "Fotku se nepodařilo uložit. Zkus to znovu." }, 500);
  }
}
