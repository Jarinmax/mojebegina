// Měsíc v kostce — poslední den měsíce večer e-mail na info@begina.cz se souhrnem
// a tabulkami v přílohách (Lucie 30. 11. 2026). Vercel Cron 28.–31. ve 19:13 UTC,
// pošle jen poslední den měsíce (pražský čas). ?mesic=RRRR-MM pošle daný měsíc hned (ruční opakování).
import { daysInMonth } from "@/lib/eshop/partnerMonthly";
import { pragueYearMonth } from "@/lib/eshop/partnerMonthlyServer";
import { emailConfig } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { loadMonthOverview } from "@/lib/ekonomika/monthOverviewData";
import { monthOverviewAttachments, monthOverviewEmailContent } from "@/lib/ekonomika/monthOverviewEmail";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const manual = /^(\d{4})-(\d{2})$/.exec(new URL(request.url).searchParams.get("mesic") ?? "");
  const today = pragueYearMonth(new Date());
  if (!manual && today.day !== daysInMonth(today)) return Response.json({ skipped: "není poslední den měsíce" });
  const year = manual ? Number(manual[1]) : today.year;
  const month = manual ? Number(manual[2]) : today.month;
  const config = emailConfig();
  if (!config || config.internalTo.length === 0) return Response.json({ skipped: "e-mail není nastavený" });
  const data = await loadMonthOverview(year, month);
  const content = monthOverviewEmailContent(data);
  const attachments = await monthOverviewAttachments(data);
  const result = await resendTransport(config.apiKey)(
    { from: config.from, to: config.internalTo, replyTo: config.replyTo, ...content, attachments },
    `mesic-v-kostce-${year}-${String(month).padStart(2, "0")}${manual ? `-rucne-${Date.now()}` : ""}`
  );
  return Response.json({ year, month, sent: result.ok, ...(result.ok ? {} : { error: result.error.slice(0, 200) }) });
}
