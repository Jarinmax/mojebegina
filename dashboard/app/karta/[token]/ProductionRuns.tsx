import { beginLabel, formatQuantity } from "@/lib/receptury/recipes";
import { litres, packLabel, runFactor, runMl } from "@/lib/receptury/runPackaging";
import type { ProductionRun } from "@/lib/receptury/productionRuns";
import type { RunBatch } from "@/lib/brigadnici/production";
import { formatCzDate } from "@/lib/vyroba/batches";
import { RunChecklist } from "@/app/rizeni-firmy/recepty/varka/[id]/RunChecklist";
import { helperRunMarkAction, helperRunProgressAction } from "../actions";

// Výroba podle receptu v kartě brigádníka (Jarin 1. 12. 2026): stejný seznam
// surovin a postupu jako „Začít výrobu“ v Receptech, s předvyplněným počtem begin.
export default function ProductionRuns({ token, runs }: { token: string; runs: { taskId: string; run: ProductionRun; batch?: RunBatch | null }[] }) {
  if (runs.length === 0) return null;
  return (
    <>
      {runs.map(({ taskId, run, batch }) => {
        const closed = run.finishedAt !== null || run.cancelledAt !== null;
        const items = run.items.map((i) => ({ name: i.name, qty: formatQuantity(i.quantity * runFactor(run), i.unit) }));
        return (
          <section key={taskId} className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-amber-300">
            <h2 className="text-lg font-semibold">🍲 {run.recipeName}</h2>
            <p className="mb-2 text-sm text-stone-600">
              {run.packaging?.length ? packLabel(run.packaging) : beginLabel(run.batchCount)} · {litres(runMl(run))}
            </p>
            {batch && (
              <p className="mb-3 rounded-lg bg-stone-100 px-3 py-2 text-sm">
                <b>Šarže: {batch.code}</b>
                {batch.bestBefore ? ` · spotřebujte do ${formatCzDate(batch.bestBefore)}` : ""}
              </p>
            )}
            <RunChecklist
              runId={run.id}
              items={items}
              steps={run.steps}
              initialItems={run.doneItems}
              initialSteps={run.doneSteps}
              readOnly={closed}
              markAction={helperRunMarkAction.bind(null, token, taskId)}
              loadAction={helperRunProgressAction.bind(null, token, taskId)}
            />
            {run.checks.length > 0 && (
              <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
                <b>Kontrolní body:</b>
                <ul className="mt-1 list-disc pl-5">
                  {run.checks.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-3 text-sm text-stone-600">Až bude všechno hotové, odškrtni úkol nahoře v seznamu – várka se tím uzavře a přiřadí k šarži.</p>
          </section>
        );
      })}
    </>
  );
}
