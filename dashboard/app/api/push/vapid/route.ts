// Veřejný VAPID klíč pro zapnutí upozornění v prohlížeči (Lucie 5. 12. 2026).
// Veřejný klíč není tajný; soukromý nikdy neopouští server.
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/data/authContext";
import { getPushConfig } from "@/lib/data/pushKeys";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Přihlaste se prosím." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const config = await getPushConfig();
  if (!config) return NextResponse.json({ error: "Upozornění zatím nejsou připravená." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ publicKey: config.publicKey }, { headers: { "Cache-Control": "no-store" } });
}
