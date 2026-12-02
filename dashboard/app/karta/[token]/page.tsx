import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { earnings, monthSummaries } from "@/lib/brigadnici/money";
import { getHelperByToken, helpersTablesExist, listDays, listPayouts, tasksFor } from "@/lib/brigadnici/server";
import KartaView from "./KartaView";
import ProductionRuns from "./ProductionRuns";
import RecipeDrafts from "./RecipeDrafts";
import { draftsForTasks, type Draft } from "@/lib/brigadnici/drafts";
import { timeLabel } from "@/lib/brigadnici/format";
import type { ProductionRun } from "@/lib/receptury/productionRuns";
import { batchesForRuns, runsForTasks } from "@/lib/brigadnici/production";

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
  const runs = await runsForTasks(tasks).catch(() => new Map<string, ProductionRun>());
  const batches = await batchesForRuns([...runs.values()].map((r) => r.id)).catch(() => new Map());
  const drafts = await draftsForTasks(tasks.map((t) => t.id)).catch(() => new Map<string, Draft>());
  const production = (
    <>
      <RecipeDrafts
        token={token}
        drafts={[...drafts].map(([taskId, d]) => ({
          taskId, id: d.id, name: d.name, finished: d.finishedAt !== null, totalWeightG: d.totalWeightG, portions: d.portions, resultNote: d.resultNote,
          lines: d.lines.map((l) => ({ id: l.id, kind: l.kind, name: l.name, amount: l.amount, unit: l.unit, text: l.text, time: timeLabel(l.createdAt) })),
        }))}
      />
      <ProductionRuns token={token} runs={[...runs].map(([taskId, run]) => ({ taskId, run, batch: batches.get(run.id) ?? null }))} />
    </>
  );
  return <KartaView token={token} name={helper.name} today={today} tasks={tasks} days={days} payouts={payouts} months={months} e={e} production={production} />;
}
