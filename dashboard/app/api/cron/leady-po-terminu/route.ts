// Leady po termínu (Lucie 29. 11. 2026, audit TOP 5 MojeBegina, bod 1) —
// každý pracovní den v 11:00 pražského času dostane každý obchodník JEDEN
// e-mail se svými leady po termínu (teplé nahoře), skrytá kopie info@begina.cz.
// Leady bez obchodníka jdou na info@begina.cz. Když není nic po termínu,
// nic se neposílá. Vercel Cron běží v UTC → dvakrát (9:03 a 10:03 UTC, viz
// vercel.json), odešle se jen v běhu, kdy je v Praze 11 h. ?vynutit=1 hned.
import { DEFAULT_INTERNAL_EMAIL, emailConfig, invoiceCopyRecipients, resolveRecipients } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { isWorkingDay, pragueDate, pragueHour } from "@/lib/eshop/overdueOrders";
import { buildOverdueLeadsEmail, groupByOwner } from "@/lib/obchod/overdueLeads";
import { loadTeamOverdueLeads } from "@/lib/obchod/overdueLeadsServer";
import { getUserProfile } from "@/lib/data/userProfiles";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const now = new Date();
  const today = pragueDate(now);
  const force = new URL(request.url).searchParams.get("vynutit") === "1";
  if (!force && pragueHour(now) !== 11) return Response.json({ sent: 0, reason: "v Praze není 11 h" });
  if (!force && !isWorkingDay(today)) return Response.json({ sent: 0, reason: "není pracovní den" });

  const config = emailConfig();
  if (!config) return Response.json({ sent: 0, reason: "e-mail není nastaven" });

  const overdue = await loadTeamOverdueLeads(now);
  if (overdue.length === 0) return Response.json({ sent: 0, reason: "nic po termínu" });

  const send = resendTransport(config.apiKey);
  let sent = 0;
  let failed = 0;
  for (const group of groupByOwner(overdue)) {
    const profile = group.ownerUserId ? await getUserProfile(group.ownerUserId) : null;
    const to = profile?.email ? resolveRecipients([profile.email], config).to : config.internalTo;
    if (to.length === 0) continue;
    const mail = buildOverdueLeadsEmail(profile?.name ?? group.ownerName, group.leads, now);
    if (!mail) continue;
    const result = await send(
      { from: config.from, to, bcc: invoiceCopyRecipients(config, to), replyTo: DEFAULT_INTERNAL_EMAIL, ...mail },
      `leady-po-terminu-${today}-${group.ownerUserId ?? "bez"}`
    );
    if (result.ok) sent += 1;
    else {
      failed += 1;
      console.error("Leady po termínu: e-mail se nepodařilo odeslat", result.error.slice(0, 200));
    }
  }
  return Response.json({ sent, failed, overdue: overdue.length });
}
