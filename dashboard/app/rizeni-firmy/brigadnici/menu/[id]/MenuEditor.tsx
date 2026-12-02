import Link from "next/link";
import type { WeeklyMenu, MenuItem } from "@/lib/brigadnici/menu";
import { COURSES, weekDays, weekLabel } from "@/lib/brigadnici/menuShared";
import * as A from "../../actions";

const input = "rounded-lg border px-2 py-2 text-base";
const btn = "rounded-lg px-3 py-2 text-sm font-medium";
const order = (c: string) => COURSES.findIndex((x) => x.key === c);
const timeFmt = (d: Date) => d.toLocaleString("cs-CZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" });

/** Detail týdenního menu pro vedení: fotky, návrh po dnech, úpravy, schválení. */
export default function MenuEditor({ m }: { m: WeeklyMenu }) {
  const days = weekDays(m.weekStart);
  const groups = [{ date: null as string | null, label: "Celý týden", short: "" }, ...days.map((d) => ({ date: d.date as string | null, label: d.name, short: d.short }))].map((g) => ({
    ...g,
    items: m.items.filter((i) => i.day === g.date).sort((a, b) => order(a.course) - order(b.course)),
  }));
  const approved = m.status === "schvaleno";

  const dayOptions = (sel: string | null) => (
    <select name="day" defaultValue={sel ?? ""} className={input}>
      <option value="">Celý týden</option>
      {days.map((d) => (
        <option key={d.date} value={d.date}>{d.name} {d.short}</option>
      ))}
    </select>
  );
  const courseOptions = (sel: string) => (
    <select name="course" defaultValue={sel} className={input}>
      {COURSES.map((c) => (
        <option key={c.key} value={c.key}>{c.label}</option>
      ))}
    </select>
  );
  const row = (i: MenuItem) => (
    <li key={i.id} className="rounded-xl bg-white p-3 ring-1 ring-neutral-200">
      <form action={A.menuEditItemAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="menuId" value={m.id} />
        <input type="hidden" name="itemId" value={i.id} />
        <textarea name="text" defaultValue={i.text} maxLength={300} rows={2} className={`${input} w-full`} />
        {dayOptions(i.day)}
        {courseOptions(i.course)}
        <input name="price" defaultValue={i.priceKc ?? ""} inputMode="decimal" placeholder="Kč" className={`${input} w-24`} />
        <button className={`${btn} bg-neutral-900 text-white`}>Uložit</button>
      </form>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-neutral-500">
        <span>
          {i.source === "foto" ? "📷 z fotky" : `✍️ ${i.authorName ?? ""}`} · {timeFmt(i.createdAt)}
          {i.editedAt ? ` · upravil(a) ${i.editedByName ?? ""} ${timeFmt(i.editedAt)}` : ""}
        </span>
        <form action={A.menuDeleteItemAction}>
          <input type="hidden" name="menuId" value={m.id} />
          <input type="hidden" name="itemId" value={i.id} />
          <button className="text-red-700 underline">smazat</button>
        </form>
      </div>
    </li>
  );

  return (
    <div className="max-w-3xl">
      <Link href="/rizeni-firmy/brigadnici/menu" className="text-sm text-neutral-600">← Všechna menu</Link>
      <h1 className="mb-1 mt-2 text-2xl font-bold">🍽 Menu na týden {weekLabel(m.weekStart)}</h1>
      <p className="mb-3 text-sm text-neutral-600">
        Kuchařka: <b>{m.cookName ?? "—"}</b> · zadáno {timeFmt(m.createdAt)}
        {m.submittedAt ? ` · odevzdáno ${timeFmt(m.submittedAt)}` : " · zatím neodevzdáno"}
        {approved && m.approvedAt ? ` · schválil(a) ${m.approvedByName ?? ""} ${timeFmt(m.approvedAt)}` : ""}
      </p>

      <div className="mb-4 flex flex-wrap gap-2">
        <form action={A.menuApproveAction}>
          <input type="hidden" name="menuId" value={m.id} />
          <input type="hidden" name="approved" value={approved ? "0" : "1"} />
          <button className={`${btn} ${approved ? "bg-neutral-200 text-neutral-800" : "bg-emerald-700 text-white"}`}>{approved ? "↩︎ Vrátit do návrhu" : "✅ Schválit menu"}</button>
        </form>
        {m.photos.length > 0 && (
          <form action={A.menuRereadAction}>
            <input type="hidden" name="menuId" value={m.id} />
            <button className={`${btn} bg-teal-50 text-teal-900 ring-1 ring-teal-300`}>🔁 Znovu přečíst poslední fotku</button>
          </form>
        )}
      </div>
      {m.aiStatus === "chyba" && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Poslední fotku se nepodařilo přečíst{m.aiError ? `: ${m.aiError}` : "."}</p>}
      {m.aiStatus === "prazdne" && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Na poslední fotce se nenašlo žádné jídlo.</p>}

      {m.photos.length > 0 && (
        <div className="mb-5 flex gap-3 overflow-x-auto">
          {m.photos.map((p) => (
            <a key={p.id} href={`/api/karta/menu-foto/${p.id}`} target="_blank" rel="noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/karta/menu-foto/${p.id}`} alt="Fotka menu" className="h-48 w-auto rounded-xl ring-1 ring-neutral-200" />
              <span className="block text-xs text-neutral-500">{p.uploadedByName} · {timeFmt(p.createdAt)}</span>
            </a>
          ))}
        </div>
      )}

      {groups.map((g) =>
        g.date === null && g.items.length === 0 ? null : (
          <section key={g.date ?? "tyden"} className="mb-4">
            <h2 className="mb-2 text-lg font-semibold">
              {g.label} <span className="text-sm font-normal text-neutral-500">{g.short}</span>
            </h2>
            {g.items.length === 0 ? <p className="text-sm text-neutral-500">Nic.</p> : <ul className="grid gap-2">{g.items.map(row)}</ul>}
          </section>
        ),
      )}

      <form action={A.menuAddItemManagerAction} className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl bg-teal-50 p-3 ring-1 ring-teal-200">
        <input type="hidden" name="menuId" value={m.id} />
        <span className="w-full text-sm font-semibold">➕ Přidat jídlo</span>
        <input name="text" required maxLength={300} placeholder="Název jídla" className={`${input} w-full`} />
        {dayOptions(null)}
        {courseOptions("hlavni")}
        <input name="price" inputMode="decimal" placeholder="Kč" className={`${input} w-24`} />
        <button className={`${btn} bg-teal-700 text-white`}>Přidat</button>
      </form>
      <p className="mt-3 text-xs text-neutral-500">Celkem {m.items.length} jídel.</p>
    </div>
  );
}
