// Upozornění z Misí na zamčený telefon (Lucie 5. 12. 2026) – Vercel Cron každých 5 minut 6–21 h.
// Autorizace jako u ostatních cronů: "Authorization: Bearer $CRON_SECRET".
import { runMiseReminders } from "@/lib/organizer/pushReminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await runMiseReminders(new Date());
  return Response.json(result);
}
