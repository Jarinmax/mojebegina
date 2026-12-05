// Provize Jardy Blahouta — měsíční přehled za minulý měsíc na info@begina.cz
// (Lucie 5. 12. 2026). Vercel Cron 1.–5. v 10:13 UTC (11:13 zimního času); pošle
// jen první pracovní den od 2. dne v měsíci. ?mesic=RRRR-MM pošle hned, &nahled=1 jen vrátí HTML.
import { pragueYearMonth } from "@/lib/eshop/partnerMonthlyServer";
import { emailConfig } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { loadJardaRewardsData } from "@/lib/data/jardaRewards";
import { isSendDay, jardaMonthlyEmail, previousMonth } from "@/lib/obchod/jardaMonthlyEmail";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const params = new URL(request.url).searchParams;
  const manual = /^(\d{4})-(\d{2})$/.exec(params.get("mesic") ?? "");
  const preview = params.get("nahled") === "1";
  const today = pragueYearMonth(new Date());
  if (!manual && !isSendDay(today)) return Response.json({ skipped: "dnes se neposílá" });
  const target = manual ? { year: Number(manual[1]), month: Number(manual[2]), key: `${manual[1]}-${manual[2]}` } : previousMonth(today);
  // Lucie 5. 12. 2026: přehled za prosinec 2026 nejdřív ukázat jí (náhled v MojeBegina), poslat až po „ano“ (?mesic=2026-12).
  if (!manual && !preview && target.key === "2026-12") return Response.json({ skipped: "prosinec 2026 čeká na schválení Lucií" });
  const data = await loadJardaRewardsData(true);
  const statement = data.statements.find((s) => s.month === target.key);
  const content = jardaMonthlyEmail({
    year: target.year,
    month: target.month,
    lines: (statement?.lines ?? []).map((l) => ({ orderNumber: l.orderNumber, customer: l.customer, kind: l.kind, label: l.label, baseKc: l.baseKc, percent: l.percent, amountKc: l.amountKc })),
    pendingProposals: data.proposals.length,
    remainingKc: data.summary.remainingKc,
  });
  if (preview) return new Response(content.html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  const config = emailConfig();
  if (!config || config.internalTo.length === 0) return Response.json({ skipped: "e-mail není nastavený" });
  const result = await resendTransport(config.apiKey)(
    { from: config.from, to: config.internalTo, replyTo: config.replyTo, ...content },
    `provize-jarda-${target.key}${manual ? `-rucne-${Date.now()}` : ""}`
  );
  return Response.json({ month: target.key, sent: result.ok, ...(result.ok ? {} : { error: result.error.slice(0, 200) }) });
}
