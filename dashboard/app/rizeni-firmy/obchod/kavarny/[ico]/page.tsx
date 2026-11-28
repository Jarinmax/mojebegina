import Link from "next/link";
import { notFound } from "next/navigation";
import { loadCafeOverview, requireCafeOverviewContext } from "@/lib/obchod/cafeOverviewServer";
import MonthBars from "../MonthBars";
import { agoText, kc0, STATE_CLASS } from "../format";
import StatusForm from "./StatusForm";

export const dynamic = "force-dynamic";

const czDate = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${Number(day)}. ${Number(m)}. ${y}`;
};

export default async function KavarnaDetailPage({ params }: { params: Promise<{ ico: string }> }) {
  if (!(await requireCafeOverviewContext())) notFound();
  const { ico } = await params;
  const { rows } = await loadCafeOverview();
  const r = rows.find((x) => x.ico === ico);
  if (!r) notFound();
  const tile = "bg-white border border-neutral-200 rounded-xl p-3";
  return (
    <div className="max-w-3xl">
      <p className="text-xs text-neutral-500">
        <Link href="/rizeni-firmy/obchod" className="hover:underline">Obchod</Link> › <Link href="/rizeni-firmy/obchod/kavarny" className="hover:underline">Přehled kaváren</Link> › {r.name}
      </p>
      <Link href="/rizeni-firmy/obchod/kavarny" className="text-sm text-neutral-500 hover:text-begina-primary-900">← Zpět na Přehled kaváren</Link>
      <div className="flex items-center gap-2 flex-wrap mt-1 mb-3">
        <h1 className="text-2xl font-semibold text-begina-primary-900">{r.name}</h1>
        <span className={`text-xs rounded-full px-2 py-0.5 ${STATE_CLASS[r.state]}`}>{r.stateLabel}</span>
        {r.shouldOrder && <span className="text-xs rounded-full px-2 py-0.5 bg-amber-100 text-amber-800">měl by už objednat</span>}
      </div>
      <p className="text-xs text-neutral-500 mb-3">
        IČO {r.ico}
        {r.organizationId && (
          <> · <Link href={`/rizeni-firmy/obchod/zakaznici/${r.organizationId}`} className="underline">karta zákazníka v CRM</Link></>
        )}
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
        <div className={tile}><p className="text-xs text-neutral-500">Nakoupili celkem</p><p className="text-lg font-semibold tabular-nums">{kc0(r.totalKc)}</p><p className="text-xs text-neutral-500">z toho doprava {kc0(r.shippingKc)}</p></div>
        <div className={tile}><p className="text-xs text-neutral-500">Náš zisk ≈</p><p className="text-lg font-semibold tabular-nums">{kc0(r.profitKc)}</p><p className="text-xs text-neutral-500">{r.goodsKc > 0 ? Math.round((r.profitKc / r.goodsKc) * 100) : 0} % ze zboží</p></div>
        <div className={tile}><p className="text-xs text-neutral-500">Nákupů</p><p className="text-lg font-semibold">{r.purchases}</p><p className="text-xs text-neutral-500">od {czDate(r.firstDate)}</p></div>
        <div className={tile}><p className="text-xs text-neutral-500">Objednávají</p><p className="text-lg font-semibold">{r.intervalDays ? `à ${r.intervalDays} dní` : "—"}</p><p className="text-xs text-neutral-500">naposledy {agoText(r.daysSinceLast)}</p></div>
      </div>

      <div className={`${tile} mb-3`}>
        <p className="text-sm font-medium text-begina-primary-900 mb-2">Nákupy po měsících</p>
        <MonthBars data={r.monthly} />
        <p className="text-xs text-neutral-500 mt-2">Posledních 30 dní {kc0(r.last30Kc)} · 30 dní předtím {kc0(r.prev30Kc)}</p>
      </div>

      {r.topProducts.length > 0 && (
        <div className={`${tile} mb-3`}>
          <p className="text-sm font-medium text-begina-primary-900 mb-2">Co nejčastěji berou</p>
          <ul className="text-sm flex flex-col gap-1">
            {r.topProducts.map((p) => (
              <li key={p.name} className="flex justify-between gap-2"><span>{p.name}</span><span className="tabular-nums text-neutral-600">{p.quantity} ks</span></li>
            ))}
          </ul>
        </div>
      )}

      <div className={tile}>
        <p className="text-sm font-medium text-begina-primary-900 mb-2">Stav a poznámka</p>
        <StatusForm ico={r.ico} status={r.status} seasonFrom={r.seasonFrom} seasonTo={r.seasonTo} note={r.note} />
      </div>
    </div>
  );
}
