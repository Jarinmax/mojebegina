// Mise — nahrání a zobrazení fotky vizitky ze schůzky. Jen Jarin a Lucie (nebo podepsaný odkaz pro asistenta).
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/data/authContext";
import { resolveBoard } from "@/lib/organizer/store";
import { getPhotoStorage } from "@/lib/prace/photoStorage";
import { VIZITKA_KEY_RE, VIZITKA_MAX_BYTES, newVizitkaKey, verifyVizitka } from "@/lib/organizer/vizitka";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });
const missing = () => new NextResponse("Fotka nebyla nalezena.", { status: 404, headers: noStore });

function sameOrigin(req: Request): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(origin).host === host; } catch { return false; }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Nepovolený požadavek." }, 403);
  const ctx = await getAuthContext();
  if (!ctx) return json({ error: "Přihlaste se prosím." }, 401);
  const board = resolveBoard(ctx, new URL(req.url).searchParams.get("pro"));
  if (!board) return json({ error: "K této nástěnce nemáte přístup." }, 403);
  const storage = getPhotoStorage();
  if (!storage) return json({ error: "Úložiště fotek není nastavené." }, 503);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length < 1000 || bytes.length > VIZITKA_MAX_BYTES) return json({ error: "Fotka je moc velká nebo prázdná." }, 413);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: "Fotka musí být JPEG." }, 415);
  const key = newVizitkaKey(board);
  try {
    await storage.put(key, bytes);
  } catch (error) {
    console.error("Mise: nahrání vizitky selhalo", error);
    return json({ error: "Fotku se nepodařilo uložit, zkus to znovu." }, 502);
  }
  return json({ ok: true, key });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? "";
  const m = key.match(VIZITKA_KEY_RE);
  if (!m) return missing();
  const sig = url.searchParams.get("sig");
  let allowed = false;
  if (sig) allowed = verifyVizitka(key, Number(url.searchParams.get("exp")), sig);
  else {
    const ctx = await getAuthContext();
    allowed = !!ctx && !!resolveBoard(ctx, m[1]);
  }
  if (!allowed) return missing();
  const storage = getPhotoStorage();
  if (!storage) return missing();
  try {
    if (storage.read) {
      const stream = await storage.read(key);
      if (!stream) return missing();
      return new NextResponse(stream, { headers: { ...noStore, "Content-Type": "image/jpeg", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" } });
    }
    if (!storage.signedGetUrl) return missing();
    return NextResponse.redirect(await storage.signedGetUrl(key), { status: 302, headers: noStore });
  } catch (error) {
    console.error("Mise: zobrazení vizitky selhalo", error);
    return missing();
  }
}
