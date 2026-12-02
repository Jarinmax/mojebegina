import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { draftVersions, getDraft, UNITS } from "@/lib/brigadnici/drafts";
import { fmtAmount, perPortion, sumIngredients } from "@/lib/brigadnici/draftSummary";
import * as A from "@/app/rizeni-firmy/brigadnici/actions";

// Nový recept z kuchyně — celý záznam pro vedení (Jarin 2. 12. 2026): suroviny
// sečtené i na porci, postup, poznámky k úpravě, kdo a kdy vařil. Vedení může
// všechno opravit. Vidí jen Lucie a Jarin (Receptury).
export const dynamic = "force-dynamic";

const dt = (d: Date) => d.toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" });
const tm = (d: Date) => d.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" });
const input = "rounded-lg border px-2 py-1.5 text-sm";
const btn = "rounded-lg px-3 py-1.5 text-sm font-medium";

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  const { id } = await params;
  const d = await getDraft(id);
  if (!d) notFound();
  const versions = await draftVersions(d.name);
  const sums = sumIngredients(d.lines);
  const steps = d.lines.filter((l) => l.kind === "step");
  const notes = d.lines.filter((l) => l.kind === "note");
  const hid = <input type="hidden" name="draftId" value={d.id} />;
  const versionNo = versions.length - versions.findIndex((v) => v.id === d.id);

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <Link href="/rizeni-firmy/recepty/navrh" className="text-sm text-neutral-600">
          ← Nové recepty z kuchyně
        </Link>
        <h1 className="text-2xl font-bold">📝 {d.name}</h1>
        <p className="text-sm text-neutral-600">
          Verze {versionNo} · vařil(a) <b>{d.madeBy ?? "?"}</b> · začátek {dt(d.startedAt)}
          {d.finishedAt ? ` · hotovo ${dt(d.finishedAt)}` : " · rozpracováno"}
          {d.createdByName ? ` · zadal(a) ${d.createdByName}` : ""}
        </p>
      </div>

      <section className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
        <h2 className="mb-1 font-semibold">🏁 Výsledek</h2>
        <p className="text-sm">
          {d.portions ? (
            <>
              <b>{d.portions} porcí</b>
              {d.totalWeightG ? ` · celkem ${fmtAmount(d.totalWeightG)} g · ${perPortion(d.totalWeightG, d.portions)} g na porci` : ""}
            </>
          ) : (
            "zatím nezapsáno"
          )}
          {d.resultNote && <span className="block text-neutral-700">{d.resultNote}</span>}
        </p>
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-blue-700">upravit výsledek / název</summary>
          <form action={A.draftResultManagerAction} className="mt-2 flex flex-wrap items-end gap-2">
            {hid}
            <input name="name" defaultValue={d.name} className={`${input} w-48`} />
            <input name="weight" defaultValue={d.totalWeightG ?? ""} placeholder="váha g" className={`${input} w-24`} />
            <input name="portions" defaultValue={d.portions ?? ""} placeholder="porcí" className={`${input} w-20`} />
            <input name="note" defaultValue={d.resultNote ?? ""} placeholder="poznámka" className={`${input} flex-1`} />
            <button className={`${btn} bg-neutral-900 text-white`}>Uložit</button>
          </form>
        </details>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-2 font-semibold">🥕 Suroviny celkem</h2>
        {sums.length === 0 ? (
          <p className="text-sm text-neutral-500">Zatím žádné.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500">
                <th className="py-1">Surovina</th>
                <th className="py-1 text-right">Celkem</th>
                <th className="py-1 text-right">Na porci</th>
              </tr>
            </thead>
            <tbody>
              {sums.map((s) => (
                <tr key={s.name + s.unit} className="border-t">
                  <td className="py-1.5">
                    {s.name}
                    {s.times > 1 && <span className="text-xs text-amber-700"> · přidáváno {s.times}×</span>}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {fmtAmount(s.amount)} {s.unit}
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-neutral-600">{perPortion(s.amount, d.portions) !== null ? `${fmtAmount(perPortion(s.amount, d.portions)!)} ${s.unit}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-2 font-semibold">👩‍🍳 Postup a poznámky (jak to šlo za sebou)</h2>
        <p className="mb-2 text-xs text-neutral-500">
          {steps.length} kroků · {notes.length} poznámek k úpravě. Brigádník zapsané neměnil – změny jsou jako poznámky. Ty můžeš cokoli opravit nebo smazat.
        </p>
        <ol className="space-y-2">
          {d.lines.map((l) => (
            <li key={l.id} className={`rounded-xl p-2 text-sm ring-1 ${l.kind === "note" ? "bg-amber-50 ring-amber-200" : l.kind === "step" ? "bg-violet-50 ring-violet-100" : "ring-neutral-200"}`}>
              <div className="flex gap-2">
                <span className="w-12 shrink-0 text-neutral-400 tabular-nums">{tm(l.createdAt)}</span>
                <span className="flex-1">
                  {l.kind === "ingredient" && (
                    <>
                      🥕 <b>{l.name}</b> {fmtAmount(l.amount ?? 0)} {l.unit}
                      {l.text && <span className="text-neutral-600"> – {l.text}</span>}
                    </>
                  )}
                  {l.kind === "step" && <>👩‍🍳 {l.text}</>}
                  {l.kind === "note" && <>✏️ {l.text}</>}
                  <span className="block text-xs text-neutral-400">
                    {l.authorName}
                    {l.editedAt ? ` · opraveno ${dt(l.editedAt)} (${l.editedByName})` : ""}
                  </span>
                </span>
              </div>
              <details className="mt-1 pl-14">
                <summary className="cursor-pointer text-xs text-blue-700">opravit</summary>
                <div className="mt-1 flex flex-wrap items-end gap-2">
                  <form action={A.draftEditLineAction} className="flex flex-1 flex-wrap items-end gap-2">
                    {hid}
                    <input type="hidden" name="lineId" value={l.id} />
                    <input type="hidden" name="kind" value={l.kind} />
                    {l.kind === "ingredient" ? (
                      <>
                        <input name="name" defaultValue={l.name ?? ""} className={`${input} w-36`} />
                        <input name="amount" defaultValue={l.amount ?? ""} className={`${input} w-20`} />
                        <select name="unit" defaultValue={l.unit ?? "g"} className={input}>
                          {UNITS.map((u) => (
                            <option key={u}>{u}</option>
                          ))}
                        </select>
                        <input name="text" defaultValue={l.text ?? ""} placeholder="poznámka" className={`${input} flex-1`} />
                      </>
                    ) : (
                      <input name="text" defaultValue={l.text ?? ""} className={`${input} flex-1`} />
                    )}
                    <button className={`${btn} bg-neutral-900 text-white`}>Uložit</button>
                  </form>
                  <form action={A.draftDeleteLineAction}>
                    {hid}
                    <input type="hidden" name="lineId" value={l.id} />
                    <button className="text-xs text-red-700 underline">smazat</button>
                  </form>
                </div>
              </details>
            </li>
          ))}
          {d.lines.length === 0 && <li className="text-sm text-neutral-500">Zatím nic zapsáno.</li>}
        </ol>

        <form action={A.draftAddLineManagerAction} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
          {hid}
          <select name="kind" className={input} defaultValue="step">
            <option value="ingredient">surovina</option>
            <option value="step">krok</option>
            <option value="note">poznámka</option>
          </select>
          <input name="name" placeholder="surovina" className={`${input} w-32`} />
          <input name="amount" placeholder="množství" className={`${input} w-20`} />
          <select name="unit" defaultValue="g" className={input}>
            {UNITS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <input name="text" placeholder="text kroku / poznámky" className={`${input} flex-1`} />
          <button className={`${btn} bg-neutral-900 text-white`}>+ Doplnit</button>
        </form>
      </section>

      {versions.length > 1 && (
        <section className="rounded-2xl bg-neutral-50 p-4 ring-1 ring-neutral-200">
          <h2 className="mb-2 font-semibold">Všechny verze „{d.name}“</h2>
          <ul className="text-sm">
            {versions.map((v, i) => (
              <li key={v.id} className="py-1">
                <Link href={`/rizeni-firmy/recepty/navrh/${v.id}`} className={v.id === d.id ? "font-semibold" : "text-blue-700 underline"}>
                  Verze {versions.length - i} · {dt(v.startedAt)} · {v.madeBy ?? "?"} · {v.portions ? `${v.portions} porcí` : "rozpracováno"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
