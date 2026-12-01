import { dayLabel, dayShort, kc, timeLabel } from "@/lib/brigadnici/format";
import { monthName, type Earnings, type MonthSummary } from "@/lib/brigadnici/money";
import type { HelperTask } from "@/lib/brigadnici/server";
import TaskList from "./TaskList";

type Pay = { id: string; paidOn: string; amountKc: number; kind: string; forMonth: string };
type Day = { id: string; day: string; amountKc: number; note: string | null };

export default function KartaView({ token, name, today, tasks, days, payouts, months, e, production }: { token: string; name: string; today: string; tasks: HelperTask[]; days: Day[]; payouts: Pay[]; months: MonthSummary[]; e: Earnings; production?: React.ReactNode }) {
  const [current, ...rest] = months;
  const older = rest.slice(0, 3);
  const done = tasks.filter((t) => t.doneAt).length;
  const first = name.split(" ")[0];

  return (
    <main className="mx-auto min-h-screen max-w-xl bg-stone-50 px-4 pb-16 pt-6 text-stone-900">
      <header className="mb-5">
        <p className="text-sm text-stone-500">Begina · {dayLabel(today)}</p>
        <h1 className="text-2xl font-bold">Ahoj {first} 👋</h1>
      </header>

      <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Dnešní úkoly</h2>
          {tasks.length > 0 && (
            <span className={`text-sm font-medium ${done === tasks.length ? "text-emerald-700" : "text-stone-500"}`}>
              {done} z {tasks.length} hotovo
            </span>
          )}
        </div>
        {tasks.length > 0 && (
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-stone-100">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / tasks.length) * 100}%` }} />
          </div>
        )}
        {tasks.length === 0 ? (
          <p className="text-stone-500">Na dnešek zatím nemáš žádné úkoly.</p>
        ) : (
          <TaskList
            token={token}
            tasks={tasks.map((t) => ({ id: t.id, title: t.title, photoRequired: t.photoRequired, doneAt: t.doneAt ? timeLabel(t.doneAt) : null, hasPhoto: !!t.photoKey }))}
          />
        )}
        {tasks.length > 0 && done === tasks.length && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-center font-medium text-emerald-800">Všechno hotovo, díky! 🎉</p>}
      </section>

      {production}

      <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
        <h2 className="mb-3 text-lg font-semibold">💰 Moje výplata</h2>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <Stat label="Dnes" value={e.todayKc === null ? "—" : kc(e.todayKc)} />
          <Stat label="Tento týden" value={kc(e.weekKc)} />
        </div>
        <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <div className="mb-2 font-semibold capitalize">{monthName(current.month)} {current.month.slice(0, 4)}</div>
          <Row label="Odpracováno (započítá se do výplaty)" value={kc(current.earnedKc)} />
          <Row label="Zálohy" value={current.advancesKc ? `− ${kc(current.advancesKc)}` : kc(0)} />
          {current.settledKc > 0 && <Row label="Už vyplaceno" value={`− ${kc(current.settledKc)}`} />}
          <div className="mt-2 flex items-baseline justify-between border-t border-amber-200 pt-2">
            <span className="font-semibold">Výplata {dayShort(current.payDay)}</span>
            <span className="text-xl font-bold tabular-nums text-amber-900">{kc(current.toPayKc)}</span>
          </div>
        </div>
        {older.length > 0 && (
          <ul className="mt-3 space-y-2 text-sm">
            {older.map((m) => (
              <li key={m.month} className="flex items-baseline justify-between rounded-xl bg-stone-50 p-3">
                <span className="capitalize">
                  {monthName(m.month)} {m.month.slice(0, 4)}
                  <span className="block text-xs normal-case text-stone-500">odpracováno {kc(m.earnedKc)}{m.advancesKc ? ` · zálohy ${kc(m.advancesKc)}` : ""}</span>
                </span>
                {m.toPayKc > 0 ? (
                  <span className="text-right font-semibold tabular-nums">
                    {kc(m.toPayKc)}
                    <span className="block text-xs font-normal text-stone-500">výplata {dayShort(m.payDay)}</span>
                  </span>
                ) : (
                  <span className="font-medium text-emerald-700">vyplaceno ✓</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
        <h2 className="mb-2 text-lg font-semibold">📅 Odpracované dny</h2>
        {days.length === 0 ? (
          <p className="text-sm text-stone-500">Zatím žádné.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {days.slice(0, 14).map((d) => (
              <li key={d.id} className="flex justify-between py-2">
                <span>
                  {dayLabel(d.day)}
                  {d.note && <span className="text-stone-500"> · {d.note}</span>}
                </span>
                <span className="font-medium tabular-nums">{kc(d.amountKc)}</span>
              </li>
            ))}
          </ul>
        )}
        {payouts.length > 0 && (
          <>
            <h3 className="mb-1 mt-4 font-semibold">Co jsem už dostal</h3>
            <ul className="divide-y divide-stone-100 text-sm">
              {payouts.slice(0, 10).map((p) => (
                <li key={p.id} className="flex justify-between py-2">
                  <span>
                    {dayLabel(p.paidOn)} · {p.kind === "vyplata" ? `výplata za ${monthName(p.forMonth)}` : "záloha"}
                  </span>
                  <span className="font-medium tabular-nums">{kc(p.amountKc)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs text-stone-500">Den se připíše, až ho Jarin potvrdí jako odpracovaný. Výplata za měsíc chodí do 15. dalšího měsíce, zálohy se z ní odečtou.</p>
      </section>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5 text-sm">
      <span className="text-stone-600">{label}</span>
      <span className="whitespace-nowrap pl-2 tabular-nums">{value}</span>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${strong ? "bg-amber-50 ring-1 ring-amber-200" : "bg-stone-50"}`}>
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`tabular-nums ${strong ? "text-lg font-bold text-amber-900" : "font-semibold"}`}>{value}</div>
    </div>
  );
}
