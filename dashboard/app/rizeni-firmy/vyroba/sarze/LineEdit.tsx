"use client";

// Úprava balení v šarži (Jarin 6. 12. 2026): opravit počet kusů a datum
// spotřeby, nebo přidat balení ze stejné várky — bez SQL v Neonu.
import { useActionState } from "react";
import { addLineAction, updateLineAction, type LineEditState } from "./actions";

const VOLUMES: Array<[number, string]> = [
  [3000, "3 l (begina)"],
  [650, "650 ml (sáček)"],
  [500, "500 ml (sáček)"],
  [200, "200 ml (ochutnávka)"],
  [100, "100 ml (ochutnávka)"],
];

const field = "rounded-lg border border-neutral-300 px-3 py-2 text-base bg-white";
const saveBtn = "rounded-full bg-begina-primary-900 text-white px-5 py-2 text-sm font-medium disabled:opacity-50";

function Message({ state }: { state: LineEditState }) {
  if (state?.error) return <p className="text-sm text-red-700 w-full">{state.error}</p>;
  if (state?.saved) return <p className="text-sm text-green-700 w-full">{state.saved}</p>;
  return null;
}

export function EditLine({ lineId, quantity, bestBefore }: { lineId: string; quantity: number; bestBefore: string | null }) {
  const [state, action, pending] = useActionState<LineEditState, FormData>(updateLineAction.bind(null, lineId), null);
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-xs underline text-neutral-600 py-1">Upravit počet / trvanlivost</summary>
      <form action={action} className="mt-2 flex flex-wrap items-end gap-3 bg-neutral-50 border border-neutral-200 rounded-lg p-3">
        <label className="flex flex-col text-xs text-neutral-600 gap-1">
          Počet kusů
          <input type="number" name="quantity" min={1} max={500} defaultValue={quantity} inputMode="numeric" className={`${field} w-24`} required />
        </label>
        <label className="flex flex-col text-xs text-neutral-600 gap-1">
          Spotřebujte do
          <input type="date" name="bestBefore" defaultValue={bestBefore ?? ""} className={field} />
        </label>
        <button className={saveBtn} disabled={pending}>
          {pending ? "Ukládám…" : "Uložit"}
        </button>
        <Message state={state} />
      </form>
    </details>
  );
}

export function AddLine({ batchId, existing, defaultBestBefore }: { batchId: string; existing: number[]; defaultBestBefore: string | null }) {
  const [state, action, pending] = useActionState<LineEditState, FormData>(addLineAction.bind(null, batchId), null);
  const free = VOLUMES.filter(([v]) => !existing.includes(v));
  if (free.length === 0) return null;
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs underline text-neutral-600 py-1">+ Přidat balení ze stejné várky</summary>
      <form action={action} className="mt-2 flex flex-wrap items-end gap-3 bg-neutral-50 border border-neutral-200 rounded-lg p-3">
        <label className="flex flex-col text-xs text-neutral-600 gap-1">
          Balení
          <select name="volumeMl" className={field} defaultValue={free[0][0]}>
            {free.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-xs text-neutral-600 gap-1">
          Počet kusů
          <input type="number" name="quantity" min={1} max={500} defaultValue={1} inputMode="numeric" className={`${field} w-24`} required />
        </label>
        <label className="flex flex-col text-xs text-neutral-600 gap-1">
          Spotřebujte do
          <input type="date" name="bestBefore" defaultValue={defaultBestBefore ?? ""} className={field} />
        </label>
        <button className={saveBtn} disabled={pending}>
          {pending ? "Ukládám…" : "Přidat"}
        </button>
        <Message state={state} />
      </form>
    </details>
  );
}
