"use client";

import { useActionState } from "react";
import { resolveRequestAction, submitRequestAction, type RequestActionState } from "./actions";

const input = "w-full min-h-11 px-3 border border-neutral-200 rounded-lg bg-white text-sm text-begina-primary-900";

function Status({ state }: { state: RequestActionState }) {
  if (!state) return null;
  return "error" in state ? <p className="text-sm text-red-700">{state.error}</p> : <p className="text-sm text-emerald-700">{state.success}</p>;
}

/** Nový požadavek pro vedení (stejné jako přes asistenta). */
export function SubmitRequestForm() {
  const [state, action, pending] = useActionState<RequestActionState, FormData>(submitRequestAction, null);
  return (
    <form action={action} className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-sm font-medium text-begina-primary-900">Nový požadavek pro vedení</p>
      <input name="title" type="text" required minLength={3} maxLength={200} placeholder="O co žádáte (jedna věta)" className={input} />
      <textarea name="body" maxLength={4000} rows={3} placeholder="Podrobnosti — proč, do kdy, kolik… (nepovinné)" className={`${input} py-2`} />
      <Status state={state} />
      <button type="submit" disabled={pending} className="self-start min-h-11 rounded-lg bg-begina-primary-900 px-4 text-sm font-medium text-begina-primary-50 disabled:opacity-50">
        {pending ? "Odesílám…" : "Odeslat vedení"}
      </button>
    </form>
  );
}

/** Vedení: vyřízeno / zamítnuto s odpovědí pro žadatele. */
export function ResolveRequestForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<RequestActionState, FormData>(resolveRequestAction, null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <input name="note" type="text" maxLength={2000} placeholder="Odpověď pro žadatele (u zamítnutí povinná)" className={input} />
      <div className="flex gap-2">
        <button type="submit" name="status" value="done" disabled={pending} className="min-h-11 rounded-lg bg-begina-primary-900 px-4 text-sm font-medium text-begina-primary-50 disabled:opacity-50">
          Vyřízeno
        </button>
        <button type="submit" name="status" value="declined" disabled={pending} className="min-h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-medium text-red-700 disabled:opacity-50">
          Zamítnout
        </button>
      </div>
      <Status state={state} />
    </form>
  );
}
