"use client";

import { useActionState, useState } from "react";
import { CAFE_STATUS_LABELS, CAFE_STATUSES, MONTHS_SHORT, type CafeStatus } from "@/lib/obchod/cafeOverview";
import { saveCafeStatusAction, type CafeStatusState } from "../actions";

export default function StatusForm({ ico, status, seasonFrom, seasonTo, note }: { ico: string; status: CafeStatus; seasonFrom: number | null; seasonTo: number | null; note: string | null }) {
  const [state, action, pending] = useActionState<CafeStatusState, FormData>(saveCafeStatusAction.bind(null, ico), null);
  const [st, setSt] = useState<CafeStatus>(status);
  const select = "border border-neutral-300 rounded-lg px-2 py-1.5 text-sm bg-white text-begina-primary-900";
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="text-sm">
        <span className="block text-xs text-neutral-500 mb-1">Stav</span>
        <select name="status" value={st} onChange={(e) => setSt(e.target.value as CafeStatus)} className={select}>
          {CAFE_STATUSES.map((s) => (
            <option key={s} value={s}>{CAFE_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </label>
      {(st === "seasonal" || st === "renew") && (
        <div className="flex items-end gap-2 text-sm">
          <label>
            <span className="block text-xs text-neutral-500 mb-1">Sezóna od</span>
            <select name="seasonFrom" defaultValue={seasonFrom ?? ""} className={select}>
              <option value="">—</option>
              {MONTHS_SHORT.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </label>
          <label>
            <span className="block text-xs text-neutral-500 mb-1">do</span>
            <select name="seasonTo" defaultValue={seasonTo ?? ""} className={select}>
              <option value="">—</option>
              {MONTHS_SHORT.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </label>
        </div>
      )}
      <label className="text-sm">
        <span className="block text-xs text-neutral-500 mb-1">Poznámka</span>
        <textarea name="note" defaultValue={note ?? ""} rows={2} maxLength={500} className="w-full border border-neutral-300 rounded-lg px-2 py-1.5 text-sm" />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="text-sm font-medium text-white bg-begina-primary-900 rounded-lg px-4 py-2 disabled:opacity-50">
          {pending ? "Ukládám…" : "Uložit stav"}
        </button>
        {state && "success" in state && <span className="text-sm text-emerald-700">{state.success}</span>}
        {state && "error" in state && <span className="text-sm text-red-700">{state.error}</span>}
      </div>
      <p className="text-xs text-neutral-500">„Podle nákupů“ = systém sám pozná Aktivní / Nenakupuje. Sezónní zákazník mimo sezónu nesvítí jako ztracený.</p>
    </form>
  );
}
