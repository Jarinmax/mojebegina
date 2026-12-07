"use client";
// Zadání výroby s balením (Lucie 7. 12. 2026): u sirupu beginy 3 l + sáčky
// 500 ml + ochutnávkové kapsičky 108 ml; u ostatních receptů jen beginy.
import { useState } from "react";
import { litres, packLabel, packOptionsFor, packTotalMl, type PackLine } from "@/lib/receptury/runPackaging";

const btn = "rounded-lg px-3 py-2 text-sm font-medium";
const input = "rounded-lg border px-3 py-2 text-base";

export default function ProductionForm({ id, day, recipes, action }: {
  id: string;
  day: string;
  recipes: { slug: string; name: string; category: string }[];
  action: (f: FormData) => Promise<void>;
}) {
  const [slug, setSlug] = useState(recipes[0]?.slug ?? "");
  const category = recipes.find((r) => r.slug === slug)?.category ?? "";
  const options = packOptionsFor(category);
  const [counts, setCounts] = useState<Record<string, string>>({ beginy: "10" });
  const lines: PackLine[] = options
    .map((o) => ({ volumeMl: o.volumeMl, count: Math.max(0, Math.floor(Number(counts[o.field] ?? 0)) || 0) }))
    .filter((l) => l.count > 0);
  const total = packTotalMl(lines);
  const empty = lines.length === 0;

  return (
    <form action={action} className="mt-3 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="day" value={day} />
      <p className="text-sm font-semibold">🍲 Výroba podle receptu</p>
      <select name="slug" required value={slug} onChange={(e) => setSlug(e.target.value)} className={`${input} mt-2 w-full min-w-0`}>
        {recipes.map((r) => (
          <option key={r.slug} value={r.slug}>
            {r.name}
          </option>
        ))}
      </select>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.field} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1 text-sm ring-1 ring-amber-200">
            <input
              name={o.field}
              type="number"
              inputMode="numeric"
              min={0}
              max={200}
              value={counts[o.field] ?? ""}
              placeholder="0"
              onChange={(e) => setCounts((c) => ({ ...c, [o.field]: e.target.value }))}
              className={`${input} w-20 text-center`}
            />
            {o.label}
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm text-neutral-700">
        {empty ? "Zadejte aspoň jedno balení." : <>Brigádník uvidí: <strong>{packLabel(lines)}</strong> · celkem uvařit {litres(total)}</>}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="photo" /> 📷 fotka na konci
        </label>
        <button disabled={empty} className={`${btn} bg-amber-700 text-white disabled:opacity-50`}>+ Zadat výrobu</button>
      </div>
    </form>
  );
}
