import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { kc } from "@/lib/brigadnici/format";
import { helperOverview, helpersTablesExist, listHelpers } from "@/lib/brigadnici/server";
import { createHelperAction } from "./actions";

// BRIGÁDNÍCI (Jarin 30. 11. 2026): karty brigádníků na DPP — denní úkoly,
// fotky, výdělky. Spravují jen Lucie a Jarin; brigádník má osobní odkaz.
export const dynamic = "force-dynamic";

export default async function BrigadniciPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  if (!(await helpersTablesExist())) notFound();
  const today = pragueToday(new Date());
  const [list, overview] = await Promise.all([listHelpers(), helperOverview(today)]);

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
                <div className="mt-2 text-sm text-neutral-700">
                  Dnes: {o && o.tasks > 0 ? `${o.done} z ${o.tasks} úkolů hotovo` : "bez úkolů"}
                </div>
                <div className="text-sm text-neutral-700">
                  Zbývá vyplatit: <b className="tabular-nums">{kc(o?.owed ?? 0)}</b>
                </div>
              </Link>
            </li>
          );
        })}
        {list.length === 0 && <li className="text-neutral-500">Zatím tu není žádný brigádník.</li>}
      </ul>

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
