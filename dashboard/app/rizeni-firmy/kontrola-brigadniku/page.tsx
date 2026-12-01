import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { addDays, isValidDay } from "@/lib/brigadnici/money";
import { dayLabel, timeLabel } from "@/lib/brigadnici/format";
import { helpersTablesExist, helpersToReview, reviewTablesExist, tasksFor } from "@/lib/brigadnici/server";
import { reviewTaskAction } from "./actions";

// KONTROLA ÚKOLŮ BRIGÁDNÍKŮ (Jarin 1. 12. 2026): kontrolní osoba (Jarda
// Blahout) vidí úkoly brigádníků, kteří jsou jí ten den svěření, a odškrtnuté
// úkoly potvrzuje „Zkontroloval jsem, úkol splněn“. Úkoly neupravuje ani nemaže.
export const dynamic = "force-dynamic";

const btn = "rounded-lg px-3 py-2 text-sm font-medium";

export default async function KontrolaPage({ searchParams }: { searchParams: Promise<{ den?: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx) notFound();
  if (!(await helpersTablesExist()) || !(await reviewTablesExist())) notFound();
  const today = pragueToday(new Date());
  const sp = await searchParams;
  const day = sp.den && isValidDay(sp.den) ? sp.den : today;
  const manager = isInvoiceIssuer(ctx);
  const helpers = await helpersToReview(ctx.userId, day, manager);
  const rows = await Promise.all(helpers.map(async (h) => ({ h, tasks: await tasksFor(h.id, day) })));
  const nav = (d: string) => `/rizeni-firmy/kontrola-brigadniku?den=${d}`;

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">🔍 Kontrola úkolů brigádníků</h1>
        <p className="text-sm text-neutral-600">Brigádník úkol odškrtne, ty ho zkontroluješ a potvrdíš. Úkoly tady neupravuješ ani nemažeš.</p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Link href={nav(addDays(day, -1))} className={`${btn} ring-1 ring-neutral-300`}>←</Link>
        <div className="text-center">
          <div className="font-semibold">{dayLabel(day)}</div>
          {day !== today && <Link href={nav(today)} className="text-xs text-blue-700">zpět na dnešek</Link>}
        </div>
        <Link href={nav(addDays(day, 1))} className={`${btn} ring-1 ring-neutral-300`}>→</Link>
      </div>

      {rows.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-neutral-600 ring-1 ring-neutral-200">Na tento den ti není svěřený žádný brigádník.</p>}

      {rows.map(({ h, tasks }) => (
        <section key={h.id} className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
          <h2 className="mb-2 text-lg font-semibold">👷 {h.name}</h2>
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li key={t.id} className={`rounded-xl p-3 ring-1 ${t.reviewedAt ? "bg-emerald-50 ring-emerald-200" : t.doneAt ? "bg-amber-50 ring-amber-200" : "ring-neutral-200"}`}>
                <div className="whitespace-pre-line font-medium">{t.title}</div>
                <div className="mt-1 text-xs text-neutral-600">
                  {t.reviewedAt
                    ? `🔍 zkontroloval ${t.reviewedByName} v ${timeLabel(t.reviewedAt)}`
                    : t.doneAt
                      ? `✅ odškrtnuto v ${timeLabel(t.doneAt)} — čeká na tvou kontrolu`
                      : "⬜ zatím nehotovo"}
                </div>
                {t.photoKey && (
                  <a href={`/api/karta/foto/${t.id}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/karta/foto/${t.id}`} alt="Fotka k úkolu" className="mt-2 max-h-48 rounded-lg" />
                  </a>
                )}
                {t.doneAt && !t.reviewedAt && (
                  <form action={reviewTaskAction} className="mt-2">
                    <input type="hidden" name="taskId" value={t.id} />
                    <button className={`${btn} bg-emerald-700 text-white`}>✓ Zkontroloval jsem, úkol splněn</button>
                  </form>
                )}
              </li>
            ))}
            {tasks.length === 0 && <li className="text-sm text-neutral-500">Na tento den žádné úkoly.</li>}
          </ul>
        </section>
      ))}
    </div>
  );
}
