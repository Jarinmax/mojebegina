import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { kc } from "@/lib/brigadnici/format";
import { dayCounts, helperOverview, helpersTablesExist, listHelpers, reviewTablesExist, supervisorFor } from "@/lib/brigadnici/server";
import { streakDays } from "@/lib/brigadnici/mise";
import { menuTablesExist } from "@/lib/brigadnici/menu";
import MiseRow from "./MiseRow";
import { WORK_ASSIGNEES } from "@/lib/data/workTasksAuth";
import { createHelperAction } from "./actions";

// BRIGÁDNÍCI (Jarin 30. 11. 2026): karty brigádníků na DPP — denní úkoly,
// fotky, výdělky. Spravují jen Lucie a Jarin; brigádník má osobní odkaz.
export const dynamic = "force-dynamic";

export default async function BrigadniciPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  if (!(await helpersTablesExist())) notFound();
  const today = pragueToday(new Date());
  const [list, overview, menuReady] = await Promise.all([listHelpers(), helperOverview(today), menuTablesExist().catch(() => false)]);
  // Mise (Jarin 2. 12. 2026): u každého dnešní %, body a série dní jako v jeho kartě.
  const streaks = new Map(await Promise.all(list.map(async (h) => [h.id, streakDays(await dayCounts(h.id, today).catch(() => []), today)] as const)));
  // Kontrolní osoby (Jarin 1. 12. 2026): Jarda má jednu kartu — Moje práce (volání,
  // úkoly, brigádníci). Tady je jen vidět, koho dnes kontroluje, a odkaz na jeho úkoly.
  const supervisors = new Map<string, string[]>();
  if (await reviewTablesExist()) {
    for (const h of list.filter((x) => x.active)) {
      const s = await supervisorFor(h.id, today);
      if (s) supervisors.set(s, [...(supervisors.get(s) ?? []), h.name]);
    }
  }
  const supervisorCards = WORK_ASSIGNEES.filter((a) => supervisors.has(a.userId) || a.name === "Jaroslav Blahout");

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">👷 Brigádníci</h1>
      <p className="mb-4 text-sm text-neutral-600">Denní úkoly, fotky z práce a výdělky. Každý brigádník má svůj odkaz do mobilu — bez hesla, vidí jen svoji kartu.</p>

      <ul className="mb-6 grid gap-3 sm:grid-cols-2">
        {list.map((h) => {
          const o = overview.get(h.id);
          return (
            <li key={h.id}>
              <Link href={`/rizeni-firmy/brigadnici/${h.id}`} className={`block rounded-2xl p-4 ring-1 hover:shadow ${h.active ? "bg-white ring-neutral-200" : "bg-neutral-50 opacity-60 ring-neutral-200"}`}>
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-semibold">{h.name}</span>
                  {!h.active && <span className="text-xs text-neutral-500">neaktivní</span>}
                </div>
                <MiseRow tasks={o?.tasks ?? 0} done={o?.done ?? 0} streak={streaks.get(h.id) ?? 0} />
                <div className="text-sm text-neutral-700">
                  Zbývá vyplatit: <b className="tabular-nums">{kc(o?.owed ?? 0)}</b>
                </div>
              </Link>
            </li>
          );
        })}
        {list.length === 0 && <li className="text-neutral-500">Zatím tu není žádný brigádník.</li>}
        {supervisorCards.map((a) => (
          <li key={a.userId}>
            <Link href={`/rizeni-firmy/brigadnici/kontrolor/${a.userId}`} className="block rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-200 hover:shadow">
              <div className="text-lg font-semibold">🧑‍💼 {a.name}</div>
              <div className="mt-2 text-sm text-neutral-700">
                Kontroluje dnes: {supervisors.get(a.userId)?.join(", ") ?? "nikoho"}
              </div>
              <div className="text-sm text-neutral-700">Otevřít jeho kartu (co vidí, koho kontroluje, jeho úkoly)</div>
            </Link>
          </li>
        ))}
      </ul>

      {menuReady && (
        <Link href="/rizeni-firmy/brigadnici/menu" className="mb-6 block rounded-2xl bg-teal-50 p-4 ring-1 ring-teal-200 hover:shadow">
          <div className="text-lg font-semibold">🍽 Týdenní menu bistra</div>
          <div className="text-sm text-neutral-700">Menu od kuchařky z fotky — úpravy a schválení</div>
        </Link>
      )}

      <form action={createHelperAction} className="flex flex-wrap items-end gap-2 rounded-2xl bg-neutral-50 p-4 ring-1 ring-neutral-200">
        <label className="flex flex-col text-sm">
          Jméno a příjmení
          <input name="name" required maxLength={80} className="rounded-lg border px-3 py-2 text-base" placeholder="Jirka Blahout" />
        </label>
        <label className="flex flex-col text-sm">
          Kč za den
          <input name="rate" type="number" min={0} defaultValue={500} className="w-28 rounded-lg border px-3 py-2 text-base" />
        </label>
        <button className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white">+ Přidat brigádníka</button>
      </form>
    </div>
  );
}

