// Organizér 1.0 (krok 2) — stejný vzhled jako Jarinovy Mise v Claude, data v MojeBegina.
// ?pro=jarin | ?pro=lucie (bez parametru = vlastní nástěnka).
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { resolveBoard } from "@/lib/organizer/store";
import { ORGANIZER_HTML } from "@/lib/organizer/template";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await getAuthContext();
  const url = new URL(req.url);
  // Po přihlášení zpátky na stejnou nástěnku (?pro=jarin|lucie), ne na vlastní prázdnou.
  if (!ctx) redirect(`/login?next=${encodeURIComponent(url.pathname + url.search)}`);
  const pro = url.searchParams.get("pro");
  if (!resolveBoard(ctx, pro)) {
    return new Response("Organizér je zatím jen pro Jarina a Lucii.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new Response(ORGANIZER_HTML, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "SAMEORIGIN" },
  });
}
