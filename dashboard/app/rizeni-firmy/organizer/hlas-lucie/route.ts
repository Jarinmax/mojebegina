// Hlas Lucie pro Mise („Lucie ti posílá pusinku“) — jen pro přihlášené Jarina a Lucii (Lucie 7. 12. 2026).
// Dřív se přehrával soubor lucie.mp3 z artefaktu; v MojeBegina chyběl (404) a ozýval se robot.
import { getAuthContext } from "@/lib/data/authContext";
import { resolveBoard } from "@/lib/organizer/store";
import { LUCIE_VOICE_MP3_BASE64 } from "@/lib/organizer/lucieVoice";

export const dynamic = "force-dynamic";

const AUDIO = Buffer.from(LUCIE_VOICE_MP3_BASE64, "base64");

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx || !resolveBoard(ctx, null)) return new Response("Nepovoleno", { status: 403 });
  return new Response(new Uint8Array(AUDIO), {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(AUDIO.length),
      "Cache-Control": "private, max-age=86400",
      "Accept-Ranges": "none",
    },
  });
}
