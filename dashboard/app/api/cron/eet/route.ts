// EET 2.0 (Lucie 11. 12. 2026) – znovu odeslat tržby, které EET zatím nepotvrdilo
// (výpadek EET, chyběl certifikát). Každých 15 minut. Autorizace "Bearer $CRON_SECRET".
import { retryPendingTrzby } from "@/lib/eet/send";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await retryPendingTrzby());
}
