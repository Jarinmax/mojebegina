"use client";

import { useActionState, useRef, useEffect } from "react";
import { assignHelperTaskAction, type AssignState } from "./brigadnikActions";

// Jarda zadává úkoly Dominice a Jirkovi (Lucie 8. 12. 2026) — velké prvky pro mobil.
export default function AssignHelperTaskForm({ helpers, today }: { helpers: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState<AssignState, FormData>(assignHelperTaskAction, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  const field = "min-h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base";
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <select name="helperId" required defaultValue={helpers.length === 1 ? helpers[0].id : ""} className={field}>
          {helpers.length > 1 && <option value="">Komu…</option>}
          {helpers.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <input type="date" name="day" required defaultValue={today} min={today} className={field} />
      </div>
      <textarea name="title" required rows={3} maxLength={2000} placeholder="Co má udělat (každý úkol zvlášť)" className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-base" />
      <label className="flex min-h-11 items-center gap-2 text-base">
        <input type="checkbox" name="photo" className="h-5 w-5" /> 📷 Povinná fotka hotové práce
      </label>
      <button disabled={pending} className="min-h-12 rounded-xl bg-begina-primary-900 px-4 text-base font-semibold text-white disabled:opacity-60">
        {pending ? "Ukládám…" : "+ Zadat úkol"}
      </button>
      {state && <p className={`rounded-lg p-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>{state.message}</p>}
    </form>
  );
}
