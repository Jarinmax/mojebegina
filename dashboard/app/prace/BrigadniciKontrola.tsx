import { timeLabel } from "@/lib/brigadnici/format";
import { runFactor } from "@/lib/receptury/runPackaging";
import { helpersTablesExist, helpersToReview, reviewTablesExist, tasksFor } from "@/lib/brigadnici/server";
import { reviewTaskAction } from "@/app/rizeni-firmy/kontrola-brigadniku/actions";
import { runsForTasks } from "@/lib/brigadnici/production";
import { formatQuantity } from "@/lib/receptury/recipes";
import type { ProductionRun } from "@/lib/receptury/productionRuns";

// Moje práce → Brigádníci (Jarin 1. 12. 2026): Jarda má jednu kartu — volání,
// svoje úkoly i odpovědnost za brigádníky svěřené mu na den. Tady jen
// kontroluje a potvrzuje odškrtnuté úkoly; nic neupravuje ani nemaže.
export default async function BrigadniciKontrola({ userId, today }: { userId: string; today: string }) {
  try {
    if (!(await helpersTablesExist()) || !(await reviewTablesExist())) return null;
  } catch {
    return null;
  }
  const helpers = await helpersToReview(userId, today, false);
  if (helpers.length === 0) return null;
  const rows = await Promise.all(helpers.map(async (h) => ({ h, tasks: await tasksFor(h.id, today) })));
  const runs: Map<string, ProductionRun> = await runsForTasks(rows.flatMap((r) => r.tasks)).catch(() => new Map<string, ProductionRun>());
  const pending = rows.reduce((n, r) => n + r.tasks.filter((t) => t.doneAt && !t.reviewedAt).length, 0);

  return (
    <section id="brigadnici" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-begina-primary-900">
        👷 Brigádníci – máš na starosti {pending > 0 && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{pending} ke kontrole</span>}
      </h2>
      {rows.map(({ h, tasks }) => (
        <div key={h.id} className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <div className="mb-2 font-medium text-begina-primary-900">{h.name}</div>
          {tasks.length === 0 && <p className="text-sm text-neutral-500">Dnes bez úkolů.</p>}
          <ul className="flex flex-col gap-2">
            {tasks.map((t) => (
              <li key={t.id} className={`rounded-lg p-2.5 text-sm ring-1 ${t.reviewedAt ? "bg-emerald-50 ring-emerald-200" : t.doneAt ? "bg-amber-50 ring-amber-200" : "ring-neutral-200"}`}>
                <div className="whitespace-pre-line">{t.title}</div>
                <div className="mt-1 text-xs text-neutral-600">
                  {t.reviewedAt ? `🔍 zkontrolováno v ${timeLabel(t.reviewedAt)}` : t.doneAt ? `✅ odškrtnuto v ${timeLabel(t.doneAt)} — zkontroluj` : "⬜ zatím nehotovo"}
                </div>
                {runs.get(t.id) &&
                  (() => {
                    const r = runs.get(t.id)!;
                    return (
                      <details className="mt-2 rounded-lg bg-white p-2 ring-1 ring-amber-200">
                        <summary className="cursor-pointer text-xs font-medium text-amber-900">
                          🍲 várka: suroviny {r.doneItems.length}/{r.items.length} · postup {r.doneSteps.length}/{r.steps.length}
                          {r.finishedAt ? " · dokončeno" : ""}
                        </summary>
                        <ul className="mt-2 space-y-0.5 text-xs">
                          {r.items.map((i, n) => (
                            <li key={`i${n}`}>
                              {r.doneItems.includes(n) ? "✅" : "⬜"} {formatQuantity(i.quantity * runFactor(r), i.unit)} {i.name}
                            </li>
                          ))}
                          {r.steps.map((st, n) => (
                            <li key={`s${n}`}>
                              {r.doneSteps.includes(n) ? "✅" : "⬜"} {n + 1}. {st}
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  })()}
                {t.photoKey && (
                  <a href={`/api/karta/foto/${t.id}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/karta/foto/${t.id}`} alt="Fotka k úkolu" className="mt-2 max-h-40 rounded-lg" />
                  </a>
                )}
                {t.doneAt && !t.reviewedAt && (
                  <form action={reviewTaskAction} className="mt-2">
                    <input type="hidden" name="taskId" value={t.id} />
                    <button className="min-h-11 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white">✓ Zkontroloval jsem, úkol splněn</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
