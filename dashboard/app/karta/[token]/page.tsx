import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { earnings, monthSummaries } from "@/lib/brigadnici/money";
import { getHelperByToken, helpersTablesExist, listDays, listPayouts, tasksFor } from "@/lib/brigadnici/server";
import KartaView from "./KartaView";

// Osobní karta brigádníka (Jarin 30. 11. 2026): bez přihlášení, jen přes
// osobní odkaz. Dnešní úkoly k odškrtnutí, u některých povinná fotka,
// a kolik si vydělal. Nic jiného z MojeBegina tu není vidět.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Moje karta — Begina", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function KartaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await helpersTablesExist())) notFound();
  const helper = await getHelperByToken(token);
  if (!helper) notFound();
  const today = pragueToday(new Date());
  const [tasks, days, payouts] = await Promise.all([tasksFor(helper.id, today), listDays(helper.id), listPayouts(helper.id)]);
  const e = earnings(
    days.map((d) => ({ day: d.day, amountKc: d.amountKc, note: d.note })),
    payouts.map((p) => ({ paidOn: p.paidOn, amountKc: p.amountKc, note: p.note })),
    today,
  );
  const months = monthSummaries(days, payouts, today);
  return <KartaView token={token} name={helper.name} today={today} tasks={tasks} days={days} payouts={payouts} months={months} e={e} />;
}
