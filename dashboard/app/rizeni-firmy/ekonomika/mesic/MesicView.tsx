import Link from "next/link";
import PenizeTabs from "../../_penize/PenizeTabs";
import { MONTH_NAMES, formatCzDate, formatKc } from "@/lib/ekonomika/economy";
import type { Group } from "@/lib/ekonomika/monthOverview";
import type { MonthOverview } from "@/lib/ekonomika/monthOverviewData";

const BASE = "/rizeni-firmy/ekonomika/mesic";
const kc = (v: number) => `${Math.round(v).toLocaleString("cs-CZ")} Kč`;
const tone = (hal: number) => (hal < 0 ? "text-red-700" : "text-green-800");
const signed = (hal: number) => `${hal > 0 ? "+" : ""}${formatKc(hal)}`;

function GroupList({ title, groups, totalHal, extra }: { title: string; groups: Group[]; totalHal: number; extra?: (g: Group) => string | null }) {
  return (
    <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div className="flex items-baseline justify-between px-3 py-2 border-b border-neutral-200 bg-neutral-50">
        <h3 className="font-semibold">{title}</h3>
        <span className="font-semibold whitespace-nowrap">{formatKc(totalHal)}</span>
      </div>
      {groups.length === 0 && <p className="px-3 py-3 text-sm text-neutral-500">Nic zapsáno.</p>}
      {groups.map((g) => (
        <details key={g.key} className="border-b border-neutral-100 last:border-0">
          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 px-3 py-2 hover:bg-neutral-50">
            <span>
              <span className="text-neutral-400 mr-1">▸</span>
              {g.label} <span className="text-xs text-neutral-500">({g.rows.length})</span>
              {extra?.(g) && <span className="block text-xs text-neutral-500 ml-4">{extra(g)}</span>}
            </span>
            <span className="whitespace-nowrap font-medium">{formatKc(g.totalHal)}</span>
          </summary>
          <ul className="px-3 pb-2 text-xs text-neutral-700">
            {g.rows.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 py-1 border-t border-neutral-100">
                <span>
                  {formatCzDate(r.entryDate)} · {r.counterparty ?? ""}
                  {r.title && r.title !== "Faktura" ? ` – ${r.title}` : ""}
                  {r.invoiceNumber ? ` · ${r.invoiceNumber}` : ""}
                </span>
                <span className="whitespace-nowrap">{formatKc(r.amountHal)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

export default function MesicView({ data, isCurrent }: { data: MonthOverview; tab?: string; isCurrent: boolean }) {
  const { year, month } = data;
  const name = MONTH_NAMES[month - 1];
  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  const diff = data.incomeHal - data.costHal;
  const goodsTotal = data.customers.reduce((s, c) => s + c.goodsKc, 0);
  const withShip = data.customers.reduce((s, c) => s + c.totalKc, 0);
  const invoiceCount = new Set(data.invoiceLines.map((l) => `${l.source}|${l.number}`)).size;
  const nextName = MONTH_NAMES[next.m - 1];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-6 text-neutral-900">
      <PenizeTabs active="prehled" />

      <section className="-mt-2 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={`/rizeni-firmy/ekonomika?rok=${year}`} className="text-sm text-begina-primary-700">← Přehled {year}</Link>
            <h2 className="text-xl font-semibold capitalize">{name} {year}{isCurrent ? " (zatím)" : ""}</h2>
          </div>
          <p className="text-sm flex gap-4">
            <Link className="underline text-neutral-600 capitalize" href={`${BASE}?rok=${prev.y}&mesic=${prev.m}`}>← {MONTH_NAMES[prev.m - 1]}</Link>
            {!isCurrent && <Link className="underline text-neutral-600 capitalize" href={`${BASE}?rok=${next.y}&mesic=${next.m}`}>{nextName} →</Link>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${BASE}/export?rok=${year}&mesic=${month}&format=xlsx`} className="rounded-lg bg-begina-primary-900 px-4 py-2 text-sm font-medium text-white">⬇ Stáhnout do Excelu</a>
          <a href={`${BASE}/export?rok=${year}&mesic=${month}&format=pdf`} className="rounded-lg border border-begina-primary-900 px-4 py-2 text-sm font-medium text-begina-primary-900">⬇ Stáhnout PDF</a>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          {[
            ["Příjmy", formatKc(data.incomeHal), "text-neutral-900"],
            ["Náklady", formatKc(data.costHal), "text-neutral-900"],
            ["Rozdíl", signed(diff), tone(diff)],
            ["Zisk Beginy", data.profit ? kc(data.profit.profitKc) : "–", "text-green-800"],
          ].map(([t, v, c]) => (
            <div key={t} className="bg-white border border-neutral-200 rounded-xl px-3 py-2 sm:p-4">
              <p className="text-xs text-neutral-500">{t}</p>
              <p className={`mt-1 text-base sm:text-xl font-semibold whitespace-nowrap ${c}`}>{v}</p>
            </div>
          ))}
        </div>
        {data.profit && <p className="text-xs text-neutral-500">Zisk Beginy = tržba bez dopravy {kc(data.profit.revenueKc)} − suroviny {kc(data.profit.ingredientsKc)} − obaly {kc(data.profit.packagingKc)} (podle receptur).</p>}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
        <GroupList
          title="Příjmy"
          groups={data.income}
          totalHal={data.incomeHal}
          extra={(g) => (g.key === "begina" ? `zboží ${formatKc(data.begina.goodsHal)} · doprava ${formatKc(data.begina.shippingHal)}` : null)}
        />
        <GroupList title="Náklady" groups={data.costs} totalHal={data.costHal} />
      </section>
      <p className="-mt-4 text-xs text-neutral-500">Klikni na skupinu a rozbalí se jednotlivé faktury a účtenky. Náklady se řadí do skupin podle názvu a prodávajícího – co se nepozná, je v „Provoz a ostatní“.</p>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Zákazníci</h2>
          <a href={`${BASE}/export?rok=${year}&mesic=${month}&format=pdf&cast=zakaznici`} className="rounded-lg border border-begina-primary-900 px-3 py-1.5 text-xs sm:text-sm font-medium text-begina-primary-900 whitespace-nowrap">⬇ Tabulka do PDF</a>
        </div>
        <p className="text-sm font-medium">{data.customers.length} zákazníků · {invoiceCount} faktur · zboží {kc(goodsTotal)} · s dopravou {kc(withShip)}</p>
        <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="text-left text-xs text-neutral-500 border-b border-neutral-200 bg-neutral-50">
              <tr>
                <th className="px-2 py-2 font-medium">#</th>
                <th className="px-2 py-2 font-medium">Zákazník</th>
                <th className="px-2 py-2 font-medium text-right">Faktur</th>
                <th className="px-2 py-2 font-medium text-right">S dopravou</th>
                <th className="px-2 py-2 font-medium text-right">Zboží</th>
                <th className="px-2 py-2 font-medium text-right">Doprava</th>
                <th className="px-2 py-2 font-medium">Úroveň na {nextName}</th>
              </tr>
            </thead>
            <tbody>
              {data.customers.map((c, i) => (
                <tr key={c.key} className="border-b border-neutral-100 last:border-0 align-top">
                  <td className="px-2 py-2 text-neutral-500">{i + 1}</td>
                  <td className="px-2 py-2">
                    <details>
                      <summary className="cursor-pointer list-none font-medium">{c.name}</summary>
                      <ul className="mt-1 text-xs text-neutral-600">
                        {data.invoiceLines
                          .filter((l) => l.customerKey === c.key)
                          .map((l, j) => (
                            <li key={j}>{l.number} · {formatCzDate(l.issueDate)} · {l.quantity}× {l.item} – {kc(l.totalKc)}</li>
                          ))}
                      </ul>
                    </details>
                  </td>
                  <td className="px-2 py-2 text-right">{c.invoices.length}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">{kc(c.totalKc)}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap font-medium">{kc(c.goodsKc)}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">{kc(c.shippingKc)}</td>
                  <td className="px-2 py-2 whitespace-nowrap">{c.tier}</td>
                </tr>
              ))}
              {data.customers.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-3 text-neutral-500">Tento měsíc zatím žádné faktury.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-neutral-500">Podle všech faktur (iDoklad + MojeBegina), bez stornovaných.{data.otherKc > 0 ? ` Montáže a jiné práce (${kc(data.otherKc)}) tu nejsou – jsou v příjmech jako Jiné příjmy.` : ""} Úroveň na další měsíc počítá partnerský program jen z objednávek přes e-shop (zboží bez dopravy) – kdo objednává jinak, má „–“. Klikni na zákazníka a uvidíš jeho faktury.</p>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Prodané produkty</h2>
          <a href={`${BASE}/export?rok=${year}&mesic=${month}&format=pdf&cast=produkty`} className="rounded-lg border border-begina-primary-900 px-3 py-1.5 text-xs sm:text-sm font-medium text-begina-primary-900 whitespace-nowrap">⬇ Tabulka do PDF</a>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="text-left text-xs text-neutral-500 border-b border-neutral-200 bg-neutral-50">
              <tr>
                <th className="px-2 py-2 font-medium">#</th>
                <th className="px-2 py-2 font-medium">Produkt</th>
                <th className="px-2 py-2 font-medium">Balení</th>
                <th className="px-2 py-2 font-medium text-right">Kusů</th>
                <th className="px-2 py-2 font-medium text-right">Tržba</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((p, i) => (
                <tr key={`${p.product}|${p.pack}`} className="border-b border-neutral-100 last:border-0">
                  <td className="px-2 py-2 text-neutral-500">{i + 1}</td>
                  <td className="px-2 py-2">{p.product}</td>
                  <td className="px-2 py-2">{p.pack}</td>
                  <td className="px-2 py-2 text-right">{p.quantity.toLocaleString("cs-CZ")}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">{kc(p.totalKc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-neutral-500">Ochutnávky zdarma a slevy nejsou v tabulce produktů (slevy jsou odečtené u zákazníků).</p>
      </section>
    </div>
  );
}
