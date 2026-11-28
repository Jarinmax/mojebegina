import Link from "next/link";
import { notFound } from "next/navigation";
import { loadCafeOverview, requireCafeOverviewContext } from "@/lib/obchod/cafeOverviewServer";
import type { CafeRow } from "@/lib/obchod/cafeOverview";
import MonthBars from "./MonthBars";
import { agoText, kc0, num0, STATE_CLASS, TREND_TEXT } from "./format";

// PŘEHLED KAVÁREN (Jarin + Lucie 28. 11. 2026): nákupy, odhad zisku, jak
// často objednávají, trend a stav (sezónní / obnovit / ukončeno). Vidí jen
// Lucie a Jarin (zisk patří k Ekonomice).
export const dynamic = "force-dynamic";

const FILTERS = [
  ["vse", "Vše"],
  ["aktivni", "Aktivní"],
  ["objednat", "Měli by objednat"],
  ["nenakupuje", "Nenakupují"],
  ["sezonni", "Sezónní"],
  ["obnovit", "Obnovit"],
  ["ukonceno", "Ukončeno / pozastaveno"],
  ["archiv", "Starší než rok"],
] as const;
type Filter = (typeof FILTERS)[number][0];

// Kdo nenakoupil přes rok a nemá ruční stav, je v „Starší než rok“ (staré zakázky, weby…).
const isArchive = (r: CafeRow) => r.status === "auto" && r.daysSinceLast > 365;

function matches(r: CafeRow, f: Filter): boolean {
  if (f === "archiv") return isArchive(r);
  if (isArchive(r)) return false;
  switch (f) {
    case "aktivni": return r.state === "active";
    case "objednat": return r.shouldOrder;
    case "nenakupuje": return r.state === "quiet";
    case "sezonni": return r.status === "seasonal";
    case "obnovit": return r.state === "renew";
    case "ukonceno": return r.state === "ended" || r.state === "paused";
    default: return true;
  }
}

export default async function KavarnyPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  if (!(await requireCafeOverviewContext())) notFound();
  const sp = await searchParams;
  const f: Filter = (FILTERS.find(([k]) => k === sp.f)?.[0] ?? "vse") as Filter;
  const { rows, monthly } = await loadCafeOverview();
  const thisMonth = monthly[monthly.length - 1];
  const prevMonths = monthly.slice(-7, -1);
  const avgPrev = prevMonths.length ? prevMonths.reduce((s, m) => s + m.kc, 0) / prevMonths.length : 0;
  const ratio = rows.reduce((s, r) => s + r.goodsKc, 0) > 0 ? rows.reduce((s, r) => s + r.profitKc, 0) / rows.reduce((s, r) => s + r.goodsKc, 0) : 0.68;
  const active = rows.filter((r) => r.state === "active").length;
  const toOrder = rows.filter((r) => r.shouldOrder).length;
  const shown = rows.filter((r) => matches(r, f));
  const pill = (on: boolean) =>
    `text-sm rounded-full border px-3 py-1.5 whitespace-nowrap ${on ? "bg-begina-primary-900 text-white border-begina-primary-900" : "bg-white text-begina-primary-900 border-neutral-300"}`;

  return (
    <div className="max-w-5xl">
      <p className="text-xs text-neutral-500">
        <Link href="/rizeni-firmy" className="hover:underline">Řízení firmy</Link> › <Link href="/rizeni-firmy/obchod" className="hover:underline">Obchod</Link> › Přehled kaváren
      </p>
      <h1 className="text-2xl font-semibold text-begina-primary-900 mt-1 mb-3">Přehled kaváren</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
        <div className="bg-white border border-neutral-200 rounded-xl p-3">
          <p className="text-xs text-neutral-500">Nákupy tento měsíc</p>
          <p className="text-xl font-semibold tabular-nums">{kc0(thisMonth?.kc ?? 0)}</p>
          {avgPrev > 0 && thisMonth && (
            <p className={`text-xs ${thisMonth.kc >= avgPrev ? "text-emerald-700" : "text-red-700"}`}>
              {thisMonth.kc >= avgPrev ? "+" : ""}{Math.round((thisMonth.kc / avgPrev - 1) * 100)} % proti průměru 6 měsíců
            </p>
          )}
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-3">
          <p className="text-xs text-neutral-500">Odhad zisku tento měsíc</p>
          <p className="text-xl font-semibold tabular-nums">≈ {kc0((thisMonth?.kc ?? 0) * 0.93 * ratio)}</p>
        </div>
        <Link href="?f=aktivni" className="bg-white border border-neutral-200 rounded-xl p-3">
          <p className="text-xs text-neutral-500">Aktivní kavárny</p>
          <p className="text-xl font-semibold">{active}</p>
        </Link>
        <Link href="?f=objednat" className="bg-amber-50 border border-amber-300 rounded-xl p-3">
          <p className="text-xs text-amber-900">Měli by už objednat</p>
          <p className="text-xl font-semibold text-amber-900">{toOrder}</p>
        </Link>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl p-3 mb-3">
        <p className="text-sm font-medium text-begina-primary-900 mb-2">Nákupy kaváren po měsících</p>
        <MonthBars data={monthly} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 mb-2">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={k === "vse" ? "?" : `?f=${k}`} className={pill(f === k)}>
            {label}
          </Link>
        ))}
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-neutral-500">
              <th className="p-2">Zákazník</th>
              <th className="p-2 text-right">Celkem</th>
              <th className="p-2 text-right">Zisk ≈</th>
              <th className="p-2 text-right">Nákupů</th>
              <th className="p-2">Objednává</th>
              <th className="p-2">Naposledy</th>
              <th className="p-2">Trend</th>
              <th className="p-2">Stav</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.ico} className="border-t border-neutral-100">
                <td className="p-2">
                  <Link href={`/rizeni-firmy/obchod/kavarny/${r.ico}`} className="font-medium text-begina-primary-900 hover:underline">
                    {r.name}
                  </Link>
                  {r.shouldOrder && <span className="block text-xs text-amber-800">měl by už objednat</span>}
                </td>
                <td className="p-2 text-right tabular-nums">{num0(r.totalKc)}</td>
                <td className="p-2 text-right tabular-nums">{num0(r.profitKc)}</td>
                <td className="p-2 text-right tabular-nums">{r.purchases}</td>
                <td className="p-2 whitespace-nowrap">{r.intervalDays ? `à ${r.intervalDays} dní` : "—"}</td>
                <td className="p-2 whitespace-nowrap">{agoText(r.daysSinceLast)}</td>
                <td className="p-2">{r.trend ? TREND_TEXT[r.trend] : ""}</td>
                <td className="p-2">
                  <span className={`text-xs rounded-full px-2 py-0.5 whitespace-nowrap ${STATE_CLASS[r.state]}`}>{r.stateLabel}</span>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={8} className="p-4 text-center text-neutral-500">Nikdo.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-neutral-500 mt-2">
        Z faktur podle IČO (MojeBegina i starší z iDokladu), bez montáží. Zisk = zboží bez dopravy − suroviny a obaly podle receptur (položky bez receptu odhadem 30 %); bez práce a energie. Trend = posledních 30 dní proti 30 dnům předtím. Klikni na zákazníka – graf jeho nákupů, co bere a jeho stav.
      </p>
    </div>
  );
}
