import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { earnings, monthSummaries } from "@/lib/brigadnici/money";
import { dayCounts, getHelperByToken, helpersTablesExist, listDays, listPayouts, tasksFor } from "@/lib/brigadnici/server";
import { personalTableExists, personalTasksFor } from "@/lib/brigadnici/personal";
import { shiftDay, streakDays, taskKind } from "@/lib/brigadnici/mise";
import KartaView from "./KartaView";
import ProductionRuns from "./ProductionRuns";
import RecipeDrafts from "./RecipeDrafts";
import MenuPanel from "./MenuPanel";
import { menusForHelperWeeks, menusForTasks, type WeeklyMenu } from "@/lib/brigadnici/menu";
import { mondayOf, nextMonday } from "@/lib/brigadnici/menuShared";
import { draftsForTasks, type Draft } from "@/lib/brigadnici/drafts";
import { timeLabel } from "@/lib/brigadnici/format";
import { filesForTasks } from "@/lib/brigadnici/taskFiles";
import type { ProductionRun } from "@/lib/receptury/productionRuns";
import { batchesForRuns, runsForTasks } from "@/lib/brigadnici/production";

// Osobní karta brigádníka (Jarin 30. 11. 2026): bez přihlášení, jen přes
// osobní odkaz. Od 2. 12. ve stejném vzhledu jako Jarinovy „Mise dne“
// a s osobní složkou, kterou vidí jen brigádník.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Moje mise — Begina", robots: { index: false, follow: false }, referrer: "no-referrer" };

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function KartaPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ d?: string; m?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!(await helpersTablesExist())) notFound();
  const helper = await getHelperByToken(token);
  if (!helper) notFound();
  const today = pragueToday(new Date());
  const min = shiftDay(today, -14);
  const max = shiftDay(today, 14);
  const day = sp.d && DAY_RE.test(sp.d) && sp.d >= min && sp.d <= max ? sp.d : today;
  const mode = sp.m === "osobni" ? "osobni" : "prace";

  const [tasks, days, payouts, counts, personal] = await Promise.all([
    tasksFor(helper.id, day),
    listDays(helper.id),
    listPayouts(helper.id),
    dayCounts(helper.id, today).catch(() => []),
    personalTableExists().then((ok) => (ok ? personalTasksFor(helper.id) : [])).catch(() => []),
  ]);
  const e = earnings(
    days.map((d) => ({ day: d.day, amountKc: d.amountKc, note: d.note })),
    payouts.map((p) => ({ paidOn: p.paidOn, amountKc: p.amountKc, note: p.note })),
    today,
  );
  const months = monthSummaries(days, payouts, today);
  const files = await filesForTasks(tasks.map((t) => t.id)).catch(() => new Map());
  const runs = await runsForTasks(tasks).catch(() => new Map<string, ProductionRun>());
  const batches = await batchesForRuns([...runs.values()].map((r) => r.id)).catch(() => new Map());
  const drafts = await draftsForTasks(tasks.map((t) => t.id)).catch(() => new Map<string, Draft>());
  const menus = await menusForTasks(tasks.map((t) => t.id)).catch(() => new Map<string, WeeklyMenu>());
  // Menu na tento a příští týden vidí kuchařka každý den (Jarin 2. 12. 2026).
  for (const m of await menusForHelperWeeks(helper.id, [mondayOf(today), nextMonday(today)]).catch(() => [])) {
    if (![...menus.values()].some((x) => x.id === m.id)) menus.set(m.helperTaskId ?? m.id, m);
  }
  const production =
    drafts.size + runs.size + menus.size > 0 ? (
      <>
        {menus.size > 0 && (
          <MenuPanel
            token={token}
            menus={[...menus].map(([taskId, m]) => ({
              taskId, id: m.id, weekStart: m.weekStart, status: m.status, aiStatus: m.aiStatus, submitted: m.submittedAt !== null,
              photos: m.photos.map((p) => p.id),
              items: m.items.map((i) => ({ id: i.id, day: i.day, course: i.course, text: i.text, priceKc: i.priceKc, source: i.source, authorName: i.authorName, edited: i.editedAt !== null })),
            }))}
          />
        )}
        <RecipeDrafts
          token={token}
          drafts={[...drafts].map(([taskId, d]) => ({
            taskId, id: d.id, name: d.name, finished: d.finishedAt !== null, totalWeightG: d.totalWeightG, portions: d.portions, resultNote: d.resultNote,
            lines: d.lines.map((l) => ({ id: l.id, kind: l.kind, name: l.name, amount: l.amount, unit: l.unit, text: l.text, time: timeLabel(l.createdAt) })),
          }))}
        />
        <ProductionRuns token={token} runs={[...runs].map(([taskId, run]) => ({ taskId, run, batch: batches.get(run.id) ?? null }))} />
      </>
    ) : null;

  const base = `/karta/${token}`;
  const q = (d: string, m: string) => {
    const s = new URLSearchParams();
    if (d !== today) s.set("d", d);
    if (m === "osobni") s.set("m", "osobni");
    const str = s.toString();
    return str ? `${base}?${str}` : base;
  };
  return (
    <KartaView
      token={token}
      name={helper.name}
      today={today}
      day={day}
      mode={mode}
      hrefs={{ prace: q(day, "prace"), osobni: q(day, "osobni"), prev: day > min ? q(shiftDay(day, -1), mode) : null, next: day < max ? q(shiftDay(day, 1), mode) : null }}
      tasks={tasks.map((t) => ({ id: t.id, title: t.title, photoRequired: t.photoRequired, doneAt: t.doneAt ? timeLabel(t.doneAt) : null, hasPhoto: !!t.photoKey, kind: taskKind(t), files: (files.get(t.id) ?? []).map((f: { id: string; filename: string; bytes: number }) => ({ id: f.id, filename: f.filename, bytes: f.bytes })) }))}
      personal={personal.map((t) => ({ id: t.id, title: t.title, done: !!t.doneAt }))}
      streak={streakDays(counts, today)}
      days={days}
      payouts={payouts}
      months={months}
      e={e}
      perBeginaKc={helper.payPerBeginaKc ?? null}
      perSacekKc={helper.payPerSacekKc ?? null}
      production={production}
    />
  );
}
