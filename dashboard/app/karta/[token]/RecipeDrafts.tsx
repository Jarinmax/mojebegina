"use client";

// Nový recept z kuchyně v kartě brigádníka (Jarin 2. 12. 2026): zapisuje suroviny,
// kroky a poznámky k úpravě. Zapsané položky už nemění — změna = nová poznámka
// nebo další surovina. Na konci celková váha a počet porcí.
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { fmtAmount, perPortion, sumIngredients } from "@/lib/brigadnici/draftSummary";
import { draftAddLineAction, draftFinishAction } from "../actions";

type Line = { id: string; kind: string; name: string | null; amount: number | null; unit: string | null; text: string | null; time: string };
export type DraftView = { taskId: string; id: string; name: string; finished: boolean; totalWeightG: number | null; portions: number | null; resultNote: string | null; lines: Line[] };

const UNITS = ["g", "ml", "ks", "kg", "l", "lžíce", "lžička", "špetka"];
const input = "rounded-xl border border-stone-300 px-3 py-3 text-base";

export default function RecipeDrafts({ token, drafts }: { token: string; drafts: DraftView[] }) {
  if (drafts.length === 0) return null;
  return (
    <>
      {drafts.map((d) => (
        <DraftCard key={d.id} token={token} d={d} />
      ))}
    </>
  );
}

function DraftCard({ token, d }: { token: string; d: DraftView }) {
  const router = useRouter();
  const [tab, setTab] = useState<"ingredient" | "step" | "note">("ingredient");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const sums = sumIngredients(d.lines);
  const steps = d.lines.filter((l) => l.kind === "step");

  const submit = (fd: FormData) =>
    start(async () => {
      const ok = await draftAddLineAction(token, d.id, fd);
      setMsg(ok ? "Zapsáno ✓" : "Nepodařilo se zapsat – vyplň název a množství.");
      if (ok) form.current?.reset();
      router.refresh();
    });

  const finish = (fd: FormData) =>
    start(async () => {
      const ok = await draftFinishAction(token, d.id, fd);
      setMsg(ok ? "Recept uložen, díky! 🎉" : "Vyplň aspoň počet porcí.");
      router.refresh();
    });

  const tabBtn = (k: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(k)} className={`flex-1 rounded-xl px-2 py-3 text-sm font-semibold ${tab === k ? "bg-violet-700 text-white" : "bg-violet-50 text-violet-900"}`}>
      {label}
    </button>
  );

  return (
    <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-violet-300">
      <h2 className="text-lg font-semibold">📝 Nový recept: {d.name}</h2>
      <p className="mb-3 text-sm text-stone-600">Zapisuj, co dáváš a co děláš. Zapsané už neměníš – když něco přidáš nebo změníš, zapiš to jako další surovinu nebo poznámku.</p>

      {sums.length > 0 && (
        <div className="mb-3 rounded-xl bg-stone-50 p-3">
          <h3 className="mb-1 text-sm font-semibold">Suroviny celkem</h3>
          <ul className="text-sm">
            {sums.map((s) => (
              <li key={s.name + s.unit} className="flex justify-between border-b border-stone-200 py-1 last:border-0">
                <span>{s.name}</span>
                <span className="tabular-nums">
                  {fmtAmount(s.amount)} {s.unit}
                  {s.times > 1 && <span className="text-stone-400"> ({s.times}×)</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {d.lines.length > 0 && (
        <ol className="mb-3 space-y-1 text-sm">
          {d.lines.map((l) => (
            <li key={l.id} className="flex gap-2">
              <span className="w-12 shrink-0 text-stone-400 tabular-nums">{l.time}</span>
              <span>
                {l.kind === "ingredient" && (
                  <>
                    🥕 <b>{l.name}</b> {fmtAmount(l.amount ?? 0)} {l.unit}
                    {l.text && <span className="text-stone-500"> – {l.text}</span>}
                  </>
                )}
                {l.kind === "step" && <>👩‍🍳 {l.text}</>}
                {l.kind === "note" && <span className="text-amber-800">✏️ {l.text}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}

      {d.finished ? (
        <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          ✓ Hotovo · {d.totalWeightG ? `${fmtAmount(d.totalWeightG)} g · ` : ""}
          {d.portions} porcí
          {d.totalWeightG && d.portions ? ` · ${perPortion(d.totalWeightG, d.portions)} g na porci` : ""}
          {d.resultNote && <span className="block">{d.resultNote}</span>}
        </p>
      ) : (
        <>
          <div className="mb-2 flex gap-2">
            {tabBtn("ingredient", "➕ Surovina")}
            {tabBtn("step", "➕ Krok")}
            {tabBtn("note", "✏️ Úprava")}
          </div>
          <form ref={form} action={submit} className="space-y-2">
            <input type="hidden" name="kind" value={tab} />
            {tab === "ingredient" ? (
              <>
                <input name="name" required placeholder="Surovina, např. cibule" className={`${input} w-full`} autoComplete="off" />
                <div className="flex gap-2">
                  <input name="amount" required inputMode="decimal" placeholder="Množství" className={`${input} w-0 flex-1`} />
                  <select name="unit" defaultValue="g" className={`${input} w-28`}>
                    {UNITS.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <input name="text" placeholder="Poznámka (nepovinné), např. nakrájená na kostičky" className={`${input} w-full`} />
              </>
            ) : (
              <textarea
                name="text"
                required
                rows={3}
                placeholder={tab === "step" ? "Co jsi udělala, např. osmažila cibuli do zlatova (5 min)" : "Úprava, např. nakonec jsem přidala ještě 50 g cibule"}
                className={`${input} w-full`}
              />
            )}
            <button disabled={pending} className="w-full rounded-xl bg-violet-700 py-3 font-semibold text-white disabled:opacity-60">
              {pending ? "Ukládám…" : "Zapsat"}
            </button>
          </form>

          <details className="mt-4 rounded-xl bg-emerald-50 p-3">
            <summary className="cursor-pointer font-semibold text-emerald-900">🏁 Hotovo – zapsat výsledek</summary>
            <form action={finish} className="mt-2 space-y-2">
              <div className="flex gap-2">
                <input name="weight" inputMode="numeric" placeholder="Celková váha (g)" className={`${input} w-0 flex-1`} />
                <input name="portions" required inputMode="numeric" placeholder="Porcí" className={`${input} w-28`} />
              </div>
              <input name="note" placeholder="Poznámka k výsledku (nepovinné)" className={`${input} w-full`} />
              <button disabled={pending} className="w-full rounded-xl bg-emerald-700 py-3 font-semibold text-white disabled:opacity-60">
                Uložit recept a dokončit úkol
              </button>
            </form>
          </details>
        </>
      )}
      {msg && <p className="mt-2 text-sm text-stone-600">{msg}</p>}
      {steps.length === 0 && !d.finished && <p className="mt-2 text-xs text-stone-400">Tip: zapisuj průběžně, ať se nic nezapomene.</p>}
    </section>
  );
}
