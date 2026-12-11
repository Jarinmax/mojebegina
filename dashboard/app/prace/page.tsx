import Link from "next/link";
import { listWorkNotifications, listWorkTasks, type WorkTaskView } from "@/lib/data/workTasks";
import { getWorkerQueueView, type WorkerQueueView } from "@/lib/data/dailyCalls";
import { getTodayCalls } from "@/lib/data/callHistory";
import { getScheduledCallsToday, type ScheduledCallItem } from "@/lib/data/leads";
import { getAuthContext } from "@/lib/data/authContext";
import { isDailyCallWorker } from "@/lib/data/dailyCallsAuth";
import { canViewJardaRewards, countPendingRewardProposals, isJardaCardManager } from "@/lib/data/jardaRewards";
import { countOpenTeamRequests, isRequestHandler } from "@/lib/data/teamRequests";
import TodayCalls from "./TodayCalls";
import ScheduledCalls from "./ScheduledCalls";
import PushSubscribeButton from "./PushSubscribeButton";
import { LUCIE_USER_ID, WORK_ASSIGNEES } from "@/lib/data/workTasksAuth";
import { pragueToday } from "@/lib/data/workTasksValidation";
import TaskCard from "./TaskCard";
import BrigadniciKontrola from "./BrigadniciKontrola";
import ZadatBrigadnikum from "./ZadatBrigadnikum";
import BrigadniciBanner from "./BrigadniciBanner";
import CreateTaskForm from "./CreateTaskForm";
import NotificationsPanel from "./NotificationsPanel";
import { toCard } from "./taskCardData";
import { fmtDay } from "./workTaskLabels";

export const dynamic = "force-dynamic";

async function loadCalls(): Promise<(WorkerQueueView & { todayCalls: Awaited<ReturnType<typeof getTodayCalls>> }) | null> {
  try {
    const [queue, todayCalls] = await Promise.all([getWorkerQueueView(), getTodayCalls()]);
    return { ...queue, todayCalls };
  } catch {
    return null; // Denní volání nemusí být pro tohoto uživatele dostupné — obrazovka úkolů funguje dál
  }
}

async function loadScheduledCalls(): Promise<ScheduledCallItem[]> {
  try {
    return await getScheduledCallsToday();
  } catch {
    return []; // CRM nemusí být pro tohoto uživatele dostupné — obrazovka úkolů funguje dál
  }
}

function Section({ title, tasks, today, isManager, empty }: { title: string; tasks: WorkTaskView[]; today: string; isManager: boolean; empty?: string }) {
  if (tasks.length === 0 && !empty) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-begina-primary-900">
        {title} ({tasks.length})
      </h2>
      {tasks.length === 0 && <p className="text-sm text-neutral-500">{empty}</p>}
      {tasks.map((t) => (
        <TaskCard key={t.id} task={toCard(t, today, isManager)} showAssignee={isManager} />
      ))}
    </section>
  );
}

export default async function PracePage() {
  const [{ isManager, today, tasks, cancelled, photosEnabled }, calls, notifications, scheduledCalls, authCtx, pendingProposals, openRequests] = await Promise.all([
    listWorkTasks(),
    loadCalls(),
    listWorkNotifications(),
    loadScheduledCalls(),
    getAuthContext(),
    countPendingRewardProposals().catch(() => 0),
    countOpenTeamRequests(),
  ]);
  const isCallWorker = isDailyCallWorker(authCtx);
  const active = tasks.filter((t) => t.status === "open" || t.status === "returned");
  const waiting = tasks.filter((t) => t.status === "submitted");
  const done = tasks.filter((t) => t.status === "done");
  const doneToday = done.filter((t) => t.doneAt && pragueToday(t.doneAt) === today);
  const callItems = calls ? [...calls.carriedOver, ...calls.today] : [];
  const totalToday = active.length + waiting.length + doneToday.length + (calls?.totalToday ?? 0);
  const doneCount = doneToday.length + (calls?.doneToday ?? 0);
  const pct = totalToday > 0 ? Math.round((doneCount / totalToday) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Hlavička jako v Misích (Jarin 3. 12. 2026): procenta dne + rychlé skoky na části karty. */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 px-4 py-4 text-white shadow">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-xl font-semibold">{isManager ? "Práce týmu" : "Moje práce"}</h1>
          <span className="text-3xl font-bold tabular-nums">{pct} %</span>
        </div>
        <p className="text-sm text-slate-300">
          Dnes {fmtDay(today)} · {active.length} nesplněných · {waiting.length} čeká na schválení · {doneToday.length} splněno dnes
          {calls ? ` · volání ${calls.doneToday}/${calls.totalToday}` : ""}
        </p>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {authCtx && <BrigadniciBanner userId={authCtx.userId} today={today} />}

      <nav className="sticky top-0 z-20 -mx-1 flex gap-2 overflow-x-auto bg-white/90 px-1 py-2 backdrop-blur">
        {calls && <a href="#volani" className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 min-h-11 inline-flex items-center">📞 Volání</a>}
        <a href="#ukoly" className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 min-h-11 inline-flex items-center">✅ Úkoly{active.length ? ` (${active.length})` : ""}</a>
        <a href="#brigadnici" className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 min-h-11 inline-flex items-center">👷 Brigádníci</a>
        <a href="#dalsi" className="shrink-0 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-700 min-h-11 inline-flex items-center">➕ Další</a>
      </nav>

      <NotificationsPanel items={notifications} />

      {/* Lucie 11. 12. 2026: upozornění si zapne i vedení (Lucie, Jarin), nejen obchodník. */}
      {isCallWorker ? <PushSubscribeButton /> : (isManager || authCtx?.userId === LUCIE_USER_ID) && <PushSubscribeButton kind="ukoly" />}


      {isCallWorker && <ScheduledCalls calls={scheduledCalls} />}

      {/* 24. 11. 2026 (Lucie): „Kontrola e-shopu – Lucie“ pryč — registr se už nepoužívá; /prace/kontrola-eshopu zůstává */}

      {isManager && (
        <>
          <Section title="Ke kontrole" tasks={waiting} today={today} isManager={isManager} />
          <CreateTaskForm assignees={WORK_ASSIGNEES} today={today} photosEnabled={photosEnabled} />
          <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-begina-primary-900">
            {WORK_ASSIGNEES.map((a) => {
              const mine = tasks.filter((t) => t.assigneeUserId === a.userId);
              return (
                <p key={a.userId}>
                  <span className="font-medium">{a.name}:</span> {mine.filter((t) => t.status === "open" || t.status === "returned").length}{" "}
                  nesplněných, {mine.filter((t) => t.status === "submitted").length} ke kontrole,{" "}
                  {mine.filter((t) => doneToday.includes(t)).length} splněno dnes
                  {calls ? ` · Denní volání ${calls.doneToday}/${calls.totalToday}` : ""}
                </p>
              );
            })}
          </div>
        </>
      )}

      {calls && (
        <section id="volani" className="flex flex-col gap-2 scroll-mt-16">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium text-begina-primary-900">
              Denní volání ({calls.doneToday}/{calls.totalToday} hotovo)
            </h2>
            <Link href="/rizeni-firmy/obchod/dnes" className="text-sm font-medium text-blue-700 underline">
              Zapsat výsledky
            </Link>
          </div>
          {callItems.length === 0 && <p className="text-sm text-neutral-500">Na dnešek nejsou žádné kontakty k volání.</p>}
          <Link href="/prace/hovory" className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium text-blue-700 min-h-11 flex items-center justify-between">
            <span>Historie hovorů a všechny kontakty</span>
            <span aria-hidden>›</span>
          </Link>
          {callItems.map((c) => (
            <div key={c.id} className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 flex items-center justify-between gap-3">
              <Link href={`/rizeni-firmy/obchod/leady/${c.leadId}?zpet=prace`} className="text-sm text-begina-primary-900 min-w-0 truncate underline decoration-neutral-300">
                {c.displayName}
              </Link>
              {c.contactPhone && (
                <a href={`tel:${c.contactPhone.replace(/\s+/g, "")}`} className="shrink-0 text-sm font-medium text-blue-700">
                  {c.contactPhone}
                </a>
              )}
            </div>
          ))}
          <TodayCalls calls={calls.todayCalls.calls} showAuthor={calls.todayCalls.allAuthors} back="prace" />
        </section>
      )}

      <div id="ukoly" className="scroll-mt-16" />
      <Section title="Úkoly" tasks={active} today={today} isManager={isManager} empty="Žádné nesplněné úkoly." />

      {!isManager && <Section title="Čeká na schválení" tasks={waiting} today={today} isManager={isManager} />}

      <div id="brigadnici" className="scroll-mt-16">{authCtx && <BrigadniciKontrola userId={authCtx.userId} today={today} />}</div>

      {authCtx && <ZadatBrigadnikum ctx={authCtx} today={today} />}

      <div id="dalsi" className="scroll-mt-16" />
      {canViewJardaRewards(authCtx) && (
        <Link href="/prace/odmeny" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-begina-primary-900 min-h-11">
          <span>{isJardaCardManager(authCtx) ? "Jarda Blahout – zákazníci a odměny" : "Moji zákazníci a odměny"}</span>
          <span className="flex items-center gap-2">
            {pendingProposals > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                {isJardaCardManager(authCtx) ? `${pendingProposals} ke schválení` : `${pendingProposals} čeká na potvrzení`}
              </span>
            )}
            <span aria-hidden>›</span>
          </span>
        </Link>
      )}

      <Link href="/prace/pozadavky" className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium text-begina-primary-900 min-h-11">
        <span>{isRequestHandler(authCtx) ? "Požadavky týmu" : "Moje požadavky pro vedení"}</span>
        <span className="flex items-center gap-2">
          {openRequests > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
              {isRequestHandler(authCtx) ? `${openRequests} čeká` : `${openRequests} čeká na vedení`}
            </span>
          )}
          <span aria-hidden>›</span>
        </span>
      </Link>

      <Section title="Splněno za posledních 7 dní" tasks={done} today={today} isManager={isManager} />

      {cancelled.length > 0 && (
        <details className="flex flex-col gap-2">
          <summary className="text-sm font-medium text-neutral-500 cursor-pointer py-2">
            Zrušené úkoly za posledních 30 dní ({cancelled.length})
          </summary>
          <div className="flex flex-col gap-2 mt-2">
            {cancelled.map((t) => (
              <TaskCard key={t.id} task={toCard(t, today, isManager)} showAssignee={isManager} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
