import Link from "next/link";
import { bigSize } from "@/lib/brigadnici/taskFilesShared";
import { countsFromNote } from "@/lib/brigadnici/pay";
import { addDays, monthName, type Earnings, type MonthSummary } from "@/lib/brigadnici/money";
import { dayLabel, dayShort, kc, timeLabel } from "@/lib/brigadnici/format";
import type { Helper, HelperTask } from "@/lib/brigadnici/server";
import * as A from "../actions";
import CopyLink from "../CopyLink";

const btn = "rounded-lg px-3 py-2 text-sm font-medium";
const input = "rounded-lg border px-3 py-2 text-base";

type Day = { id: string; day: string; amountKc: number; note: string | null };
type Pay = { id: string; paidOn: string; amountKc: number; kind: string; forMonth: string; note: string | null };
type Tpl = { id: string; name: string; tasks: { title: string; photo: boolean }[] };
export type DraftInfo = { id: string; ingredients: number; steps: number; notes: number; finished: boolean; portions: number | null };
export type RunInfo = { id: string; items: number; doneItems: number; steps: number; doneSteps: number; finished: boolean; batchCount: number };
type Supervision = { staff: { id: string; name: string }[]; defaultId: string | null; override: string | null | undefined } | null;

export default function HelperView({ helper, day, today, tasks, days, payouts, templates, months, e, link, supervision, recipes, runs, drafts, draftsReady, menus, menuReady, menuWeeks, taskFiles = {}, miseHref = "/rizeni-firmy/organizer", beginyDone = 0 }: {
  helper: Helper; day: string; today: string; tasks: HelperTask[]; days: Day[]; payouts: Pay[]; templates: Tpl[]; months: MonthSummary[]; e: Earnings; link: string; supervision: Supervision;
  recipes: { slug: string; name: string }[]; runs: Record<string, RunInfo>;
  drafts: Record<string, DraftInfo>; draftsReady: boolean;
  menus: Record<string, { id: string; items: number; photos: number; status: string; submitted: boolean }>; menuReady: boolean; menuWeeks: { value: string; label: string; next: boolean }[];
  taskFiles?: Record<string, { id: string; filename: string; bytes: number }[]>;
  miseHref?: string;
  beginyDone?: number;
}) {
  const nameOf = (uid: string | null | undefined) => (uid ? supervision?.staff.find((s) => s.id === uid)?.name ?? "neznámý uživatel" : "nikdo");
  const effective = supervision ? (supervision.override !== undefined ? supervision.override : supervision.defaultId) : null;
  const id = helper.id;
  const worked = days.find((d) => d.day === day);
  const hid = <input type="hidden" name="id" value={id} />;
  const hday = <input type="hidden" name="day" value={day} />;
  const nav = (d: string) => `/rizeni-firmy/brigadnici/${id}?den=${d}`;

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        {/* Zpět do vlastních Misí (Lucie 5. 12. 2026) */}
        <a href={miseHref} className="mb-2 inline-flex min-h-[44px] items-center rounded-xl bg-neutral-900 px-4 font-semibold text-white">
          ← Zpět do Misí
        </a>
        <div>
          <Link href="/rizeni-firmy/brigadnici" className="text-sm text-neutral-600">
            ← Brigádníci
          </Link>
        </div>
        <h1 className="text-2xl font-bold">👷 {helper.name}</h1>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-2 font-semibold">📱 Odkaz do mobilu</h2>
        <CopyLink url={link} />
        <p className="mt-2 text-xs text-neutral-500">Pošli mu ho třeba přes WhatsApp a ať si ho uloží na plochu. Kdo má odkaz, vidí kartu — když se ztratí, vydej nový (starý přestane fungovat).</p>
        <form action={A.regenerateTokenAction} className="mt-2">
          {hid}
          <button className={`${btn} ring-1 ring-neutral-300`}>Vydat nový odkaz</button>
        </form>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Link href={nav(addDays(day, -1))} className={`${btn} ring-1 ring-neutral-300`}>
            ←
          </Link>
          <div className="text-center">
            <div className="font-semibold">{dayLabel(day)}</div>
            {day !== today && (
              <Link href={nav(today)} className="text-xs text-blue-700">
                zpět na dnešek
              </Link>
            )}
          </div>
          <Link href={nav(addDays(day, 1))} className={`${btn} ring-1 ring-neutral-300`}>
            →
          </Link>
        </div>

        <h2 className="mb-2 font-semibold">✅ Úkoly na den</h2>
        <ul className="mb-3 space-y-2">
          {tasks.map((t) => (
            <li key={t.id} className={`rounded-xl p-3 ring-1 ${t.doneAt ? "bg-emerald-50 ring-emerald-200" : "ring-neutral-200"}`}>
              <div className="flex items-start gap-2">
                <span className="mt-0.5">{t.doneAt ? "✅" : "⬜"}</span>
                <div className="flex-1">
                  <div className={`whitespace-pre-line ${t.doneAt ? "text-neutral-600" : "font-medium"}`}>{t.title}</div>
                  <div className="text-xs text-neutral-500">
                    {t.photoRequired && "📷 vyžaduje fotku · "}
                    {t.doneAt ? `hotovo v ${timeLabel(t.doneAt)}` : "zatím nehotovo"}
                    {t.reviewedAt && <span className="text-emerald-700"> · 🔍 zkontroloval {t.reviewedByName} v {timeLabel(t.reviewedAt)}</span>}
                    {t.doneAt && !t.reviewedAt && supervision && effective && <span className="text-amber-700"> · čeká na kontrolu ({nameOf(effective)})</span>}
                  </div>
                  {(taskFiles[t.id] ?? []).length > 0 && (
                    <div className="mt-1 grid gap-1">
                      {taskFiles[t.id].map((f) => (
                        <a key={f.id} href={`/api/karta/soubor/${f.id}`} className="flex items-center justify-between gap-2 rounded-lg bg-sky-50 px-2 py-1.5 text-sm text-sky-900 ring-1 ring-sky-200">
                          <span className="min-w-0 truncate">🎬 {f.filename}</span>
                          <span className="shrink-0 text-xs">{bigSize(f.bytes)} · ⬇️ stáhnout</span>
                        </a>
                      ))}
                    </div>
                  )}
                  {menus[t.id] && (
                    <Link href={`/rizeni-firmy/brigadnici/menu/${menus[t.id].id}`} className="mt-1 block text-xs text-teal-800 underline">
                      🍽 menu: fotky {menus[t.id].photos} · jídla {menus[t.id].items}
                      {menus[t.id].status === "schvaleno" ? " · schváleno" : menus[t.id].submitted ? " · odevzdáno, čeká na tebe" : ""} → otevřít a upravit
                    </Link>
                  )}
                  {drafts[t.id] && (
                    <Link href={`/rizeni-firmy/recepty/navrh/${drafts[t.id].id}`} className="mt-1 block text-xs text-violet-800 underline">
                      📝 recept: suroviny {drafts[t.id].ingredients} · kroky {drafts[t.id].steps} · poznámky {drafts[t.id].notes}
                      {drafts[t.id].finished ? ` · hotovo, ${drafts[t.id].portions ?? "?"} porcí` : ""} → otevřít celý recept
                    </Link>
                  )}
                  {runs[t.id] && (
                    <Link href={`/rizeni-firmy/recepty/varka/${runs[t.id].id}`} className="mt-1 block text-xs text-amber-800 underline">
                      🍲 várka: suroviny {runs[t.id].doneItems}/{runs[t.id].items} · postup {runs[t.id].doneSteps}/{runs[t.id].steps}
                      {runs[t.id].finished ? " · dokončeno" : ""} → otevřít
                    </Link>
                  )}
                  {!runs[t.id] && !t.doneAt && /^\W*výroba\s*:/iu.test(t.title) && recipes.length > 0 && (
                    <form action={A.attachRecipeAction} className="mt-2 grid max-w-full gap-2 rounded-lg bg-amber-50 p-2 ring-1 ring-amber-200">
                      {hid}
                      <input type="hidden" name="taskId" value={t.id} />
                      <span className="text-xs text-amber-900">⚠️ Tenhle výrobní úkol nemá recept – brigádník nevidí suroviny ani postup.</span>
                      <select name="slug" defaultValue={guessRecipe(recipes, t.title)} className={`${input} w-full min-w-0`}>
                        <option value="">— vyber recept —</option>
                        {recipes.map((r) => (
                          <option key={r.slug} value={r.slug}>{r.name}</option>
                        ))}
                      </select>
                      <button className={`${btn} bg-amber-600 text-white`}>📋 Připojit recept</button>
                    </form>
                  )}
                  {runs[t.id] && !t.doneAt && !runs[t.id].finished && (
                    <form action={A.setProductionCountAction} className="mt-2 flex flex-wrap items-center gap-2">
                      {hid}
                      <input type="hidden" name="taskId" value={t.id} />
                      <label className="text-sm font-medium">Počet begin:</label>
                      <input name="count" type="number" min={1} max={200} required defaultValue={runs[t.id].batchCount} className={`${input} w-20 text-center`} />
                      <button className={`${btn} bg-amber-600 text-white`}>Změnit počet</button>
                    </form>
                  )}
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs text-blue-700">upravit</summary>
                    <form action={A.editTaskAction} className="mt-2 space-y-2">
                      {hid}
                      <input type="hidden" name="taskId" value={t.id} />
                      <textarea name="title" required maxLength={2000} rows={3} defaultValue={t.title} className={`${input} w-full`} />
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1 text-sm">
                          <input type="checkbox" name="photo" defaultChecked={t.photoRequired} /> 📷 vyžaduje fotku
                        </label>
                        <button className={`${btn} bg-neutral-900 text-white`}>Uložit úpravu</button>
                      </div>
                    </form>
                  </details>
                  {t.photoKey && (
                    <a href={`/api/karta/foto/${t.id}`} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/karta/foto/${t.id}`} alt="Fotka k úkolu" className="mt-2 max-h-40 rounded-lg" />
                    </a>
                  )}
                </div>
                <form action={t.doneAt ? A.reopenTaskAction : A.deleteTaskAction}>
                  {hid}
                  <input type="hidden" name="taskId" value={t.id} />
                  <button className="text-xs text-neutral-500 underline">{t.doneAt ? "vrátit" : "smazat"}</button>
                </form>
              </div>
            </li>
          ))}
          {tasks.length === 0 && <li className="text-sm text-neutral-500">Na tento den zatím žádné úkoly.</li>}
        </ul>

        {supervision && (
          <div className="mb-3 rounded-xl bg-neutral-50 p-3 text-sm ring-1 ring-neutral-200">
            <div className="mb-2">
              🔍 Kontroluje {day === today ? "dnes" : "tento den"}: <b>{nameOf(effective)}</b>
            </div>
            <form action={A.setDaySupervisorAction} className="flex flex-wrap items-center gap-2">
              {hid}
              {hday}
              <select name="supervisor" defaultValue={supervision.override === undefined ? "default" : supervision.override ?? "-"} className={input}>
                <option value="default">jako obvykle ({nameOf(supervision.defaultId)})</option>
                <option value="-">tento den nikdo</option>
                {supervision.staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button className={`${btn} ring-1 ring-neutral-300`}>Uložit na tento den</button>
            </form>
          </div>
        )}

        <form action={A.addTaskAction} className="flex flex-wrap items-center gap-2">
          {hid}
          {hday}
          <textarea name="title" required maxLength={2000} rows={3} placeholder={"Nový úkol, např. Nakrájet 20 kg dýně\n(další řádky = podrobnosti: pro koho, kolik, adresa…)"} className={`${input} w-full min-w-0`} />
          <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" name="photo" /> 📷 vyžaduje fotku
          </label>
          <button className={`${btn} bg-neutral-900 text-white`}>+ Přidat</button>
        </form>

        {recipes.length > 0 && (
          <form action={A.addProductionTaskAction} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
            {hid}
            {hday}
            <span className="w-full text-sm font-semibold">🍲 Výroba podle receptu</span>
            <select name="slug" required className={input}>
              {recipes.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-sm">
              <input name="beginy" type="number" min={1} max={100} defaultValue={10} className={`${input} w-20`} /> begin
            </label>
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" name="photo" /> 📷 fotka na konci
            </label>
            <button className={`${btn} bg-amber-700 text-white`}>+ Zadat výrobu</button>
          </form>
        )}

        {draftsReady && (
          <form action={A.addDraftTaskAction} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-violet-50 p-3 ring-1 ring-violet-200">
            {hid}
            {hday}
            <span className="w-full text-sm font-semibold">📝 Nový recept (zapisuje suroviny, postup a porce)</span>
            <input name="name" required maxLength={120} placeholder="Název, např. Bramborový salát" className={`${input} min-w-0 flex-1`} />
            <button className={`${btn} bg-violet-700 text-white`}>+ Zadat nový recept</button>
          </form>
        )}

        {menuReady && (
          <form action={A.addMenuTaskAction} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-teal-50 p-3 ring-1 ring-teal-200">
            {hid}
            {hday}
            <span className="w-full text-sm font-semibold">🍽 Menu na týden (kuchařka vyfotí menu, appka z něj udělá návrh)</span>
            <select name="week" defaultValue={menuWeeks.find((w) => w.next)?.value} className={`${input} min-w-0 flex-1`}>
              {menuWeeks.map((w) => (
                <option key={w.value} value={w.value}>Týden {w.label}{w.next ? " (příští)" : ""}</option>
              ))}
            </select>
            <button className={`${btn} bg-teal-700 text-white`}>+ Zadat menu</button>
          </form>
        )}

        <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
          {templates.length > 0 && (
            <form action={A.applyTemplateAction} className="flex gap-2">
              {hid}
              {hday}
              <select name="templateId" className={input}>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.tasks.length})
                  </option>
                ))}
              </select>
              <button className={`${btn} ring-1 ring-neutral-300`}>Vložit šablonu</button>
            </form>
          )}
          {tasks.length > 0 && (
            <form action={A.saveTemplateAction} className="flex gap-2">
              {hid}
              {hday}
              <input name="name" required placeholder="Název šablony, např. Dýně" className={`${input} w-44`} />
              <button className={`${btn} ring-1 ring-neutral-300`}>Uložit den jako šablonu</button>
            </form>
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-2 font-semibold">🕒 Odpracováno — {dayLabel(day)}</h2>
        {helper.payPerBeginaKc ? (
          // Za hotovou beginu (Lucie + Jarin 5. 12. 2026): žádná denní sazba, teplé jídlo je v ceně.
          <form action={A.setDayAction} className="flex flex-wrap items-end gap-2">
            {hid}
            {hday}
            <p className="w-full text-sm text-neutral-700">
              Placeno jen za hotové kusy: <b>{helper.payPerBeginaKc} Kč za beginu 3 l</b>
              {helper.payPerSacekKc ? <> a <b>{helper.payPerSacekKc} Kč za sáček 500 ml</b></> : null} (vč. teplého jídla a 4 nápojů). Z dokončených várek dne: <b>{beginyDone}</b> begin.
            </p>
            <label className="flex flex-col text-sm">
              Hotových begin
              <input name="beginy" type="number" min={0} max={500} required defaultValue={worked ? countsFromNote(worked.note)?.beginy ?? Math.round(worked.amountKc / helper.payPerBeginaKc) : beginyDone} className={`${input} w-24 text-center`} />
            </label>
            {helper.payPerSacekKc ? (
              <label className="flex flex-col text-sm">
                Hotových sáčků 500 ml
                <input name="sacky" type="number" min={0} max={2000} defaultValue={worked ? countsFromNote(worked.note)?.sacky ?? 0 : 0} className={`${input} w-24 text-center`} />
              </label>
            ) : null}
            <label className="flex flex-1 flex-col text-sm">
              Poznámka (nepovinná)
              <input name="note" placeholder="např. Dýňová polévka" className={input} />
            </label>
            <button className={`${btn} bg-emerald-700 text-white`}>{worked ? "Uložit změnu" : "✓ Zapsat výdělek"}</button>
            {worked && <p className="w-full text-sm text-neutral-600">Zapsáno: {worked.amountKc} Kč · {worked.note}</p>}
          </form>
        ) : (
        <form action={A.setDayAction} className="flex flex-wrap items-end gap-2">
          {hid}
          {hday}
          <label className="flex flex-col text-sm">
            Kč
            <input name="amount" type="number" min={0} defaultValue={worked?.amountKc ?? helper.dailyRateKc} className={`${input} w-28`} />
          </label>
          <label className="flex flex-1 flex-col text-sm">
            Poznámka
            <input name="note" defaultValue={worked?.note ?? "jídlo + pití"} className={input} />
          </label>
          <button className={`${btn} bg-emerald-700 text-white`}>{worked ? "Uložit změnu" : "✓ Den odpracován"}</button>
        </form>
        )}
        {worked && (
          <form action={A.clearDayAction} className="mt-2">
            {hid}
            {hday}
            <button className="text-xs text-neutral-500 underline">zrušit odpracovaný den</button>
          </form>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-1 font-semibold">💰 Výplaty a zálohy</h2>
        <p className="mb-3 text-xs text-neutral-500">Výplata za měsíc do 15. dalšího měsíce, zálohy během měsíce se z ní odečtou.</p>
        <ul className="mb-4 space-y-2">
          {months.slice(0, 4).map((m) => (
            <li key={m.month} className={`rounded-xl p-3 text-sm ring-1 ${m.toPayKc > 0 ? "bg-amber-50 ring-amber-200" : "bg-neutral-50 ring-neutral-200"}`}>
              <div className="flex items-baseline justify-between">
                <span className="font-semibold capitalize">
                  {monthName(m.month)} {m.month.slice(0, 4)}
                </span>
                <span className="tabular-nums">
                  {m.toPayKc > 0 ? (
                    <>
                      doplatit <b className="text-amber-900">{kc(m.toPayKc)}</b> do {dayShort(m.payDay)}
                    </>
                  ) : m.earnedKc > 0 ? (
                    <span className="text-emerald-700">vyplaceno ✓</span>
                  ) : (
                    "—"
                  )}
                </span>
              </div>
              <div className="text-xs text-neutral-600">
                odpracováno {kc(m.earnedKc)} · zálohy {kc(m.advancesKc)} · výplata {kc(m.settledKc)}
              </div>
            </li>
          ))}
        </ul>
        <form action={A.addPayoutAction} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
          {hid}
          <label className="flex flex-col text-sm">
            Co
            <select name="kind" className={input} defaultValue="zaloha">
              <option value="zaloha">Záloha</option>
              <option value="vyplata">Výplata</option>
            </select>
          </label>
          <label className="flex flex-col text-sm">
            Za měsíc
            <input name="month" type="month" defaultValue={today.slice(0, 7)} required className={input} />
          </label>
          <label className="flex flex-col text-sm">
            Datum
            <input name="day" type="date" defaultValue={today} className={input} />
          </label>
          <label className="flex flex-col text-sm">
            Kč
            <input name="amount" type="number" min={1} required className={`${input} sm:w-28`} />
          </label>
          <label className="col-span-2 flex flex-col text-sm sm:flex-1">
            Poznámka
            <input name="note" placeholder="hotově / převodem" className={input} />
          </label>
          <button className={`${btn} col-span-2 bg-neutral-900 text-white`}>Zapsat</button>
        </form>
        {payouts.length > 0 && (
          <ul className="mt-3 divide-y text-sm">
            {payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  {dayLabel(p.paidOn)} · {p.kind === "vyplata" ? "výplata" : "záloha"} za {monthName(p.forMonth)}
                  {p.note && <span className="text-neutral-500"> · {p.note}</span>}
                </span>
                <span className="flex items-center gap-3">
                  <b className="tabular-nums">{kc(p.amountKc)}</b>
                  <form action={A.deletePayoutAction}>
                    {hid}
                    <input type="hidden" name="payoutId" value={p.id} />
                    <button className="text-xs text-neutral-500 underline">smazat</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rounded-2xl bg-neutral-50 p-4 ring-1 ring-neutral-200">
        <summary className="cursor-pointer font-semibold">⚙️ Nastavení</summary>
        <form action={A.updateHelperAction} className="mt-3 flex flex-wrap items-end gap-2">
          {hid}
          <label className="flex flex-col text-sm">
            Jméno
            <input name="name" defaultValue={helper.name} className={input} />
          </label>
          <label className="flex flex-col text-sm">
            Odměna
            <select name="payMode" defaultValue={helper.payPerBeginaKc ? "begina" : "day"} className={input}>
              <option value="day">za den</option>
              <option value="begina">za hotové kusy (beginy, sáčky)</option>
            </select>
          </label>
          <label className="flex flex-col text-sm">
            Kč za den
            <input name="rate" type="number" min={0} defaultValue={helper.dailyRateKc} className={`${input} w-28`} />
          </label>
          <label className="flex flex-col text-sm">
            Kč za beginu
            <input name="perBegina" type="number" min={0} defaultValue={helper.payPerBeginaKc ?? 40} className={`${input} w-28`} />
          </label>
          <label className="flex flex-col text-sm">
            Kč za sáček 500 ml
            <input name="perSacek" type="number" min={0} defaultValue={helper.payPerSacekKc ?? 7} className={`${input} w-28`} />
          </label>
          <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" name="active" defaultChecked={helper.active} /> aktivní (odkaz funguje)
          </label>
          <button className={`${btn} ring-1 ring-neutral-300`}>Uložit</button>
        </form>
        {supervision && (
          <form action={A.setDefaultSupervisorAction} className="mt-3 flex flex-wrap items-end gap-2">
            {hid}
            <label className="flex flex-col text-sm">
              Obvyklá kontrolní osoba
              <select name="supervisor" defaultValue={supervision.defaultId ?? "-"} className={input}>
                <option value="-">nikdo</option>
                {supervision.staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <button className={`${btn} ring-1 ring-neutral-300`}>Uložit</button>
          </form>
        )}
      </details>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${strong ? "bg-amber-50 ring-1 ring-amber-200" : "bg-neutral-50"}`}>
      <div className="text-xs text-neutral-500">{label}</div>
      <div className={`tabular-nums ${strong ? "font-bold text-amber-900" : "font-semibold"}`}>{value}</div>
    </div>
  );
}

/** Předvybraný recept podle názvu v úkolu („Výroba: Tomatová polévka – 8 begin“). */
function guessRecipe(recipes: { slug: string; name: string }[], title: string): string {
  const fold = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const m = title.split("\n")[0].match(/^\W*výroba\s*:\s*(.+?)\s*(?:[–—-]\s*\d|$)/iu);
  if (!m) return "";
  const n = fold(m[1]);
  return recipes.find((r) => fold(r.name) === n)?.slug ?? "";
}
