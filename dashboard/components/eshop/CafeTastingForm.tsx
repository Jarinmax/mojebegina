"use client";

// Vzorky k první begině (20. 11. 2026, přepracováno 24. 11. 2026) — begina 3 l,
// výběr vzorků (z každého nejvýš 1 kus), průběžný součet, pak do košíku a rovnou
// do pokladny. Bez IČO; nárok na dárek ověří pokladna podle e-mailu.
// Kdo chce jen ochutnat, vybírá v kartách nahoře na stránce Pro kavárny (CafeStartCards, 24. 11. 2026). Pravidla a texty: lib/eshop/cafeTasting.ts.
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CAFE_TASTING_ELIGIBLE_TEXT,
  CAFE_TASTING_EXTRA_TEXT,
  CAFE_TASTING_ONCE_TEXT,
  CAFE_TASTING_CREDIT_ENABLED,
  CAFE_TASTING_CREDIT_TEXT,
  CAFE_TASTING_DELIVERY,
  CAFE_TASTING_HEADING,
  CAFE_TASTING_GIFT_TEXT,
  CAFE_TASTING_BEGINA_HEADING,
  CAFE_TASTING_NEED_BEGINA_PICK,
  CAFE_TASTING_ITEMS,
  CAFE_TASTING_NEED_ITEM,
  CAFE_TASTING_SOUPS_HEADING,
  CAFE_TASTING_SYRUPS_HEADING,
  CAFE_TASTING_MULLED_HEADING,
  CAFE_TASTING_DRINKS_HEADING,
  CAFE_TASTING_OTHER_SAMPLES,
  CAFE_TASTING_FREE,
  CAFE_TASTING_PRICE_KC,
  cafeTastingTotalKc,
  freeTastingSkus,
  tastingFreeKind,
  type CafeTastingItem,
} from "@/lib/eshop/cafeTasting";
import { formatKc, formatPrice } from "@/lib/format";
import { useCart } from "./useCart";
import { useEshopHref } from "./EshopBase";

const input =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 h-12 text-base text-[#2A2622] focus:outline-none focus:ring-2 focus:ring-[#A51C1C]";

// 22. 11. 2026 (Lucie): polopatě — vybrané vzorky zdarma zeleně se štítkem
// „zdarma“, každý další vzorek má u sebe „+49 Kč“.
export function ItemList({ items, chosen, free, toggle }: { items: readonly CafeTastingItem[]; chosen: Set<string>; free: Set<string>; toggle: (sku: string) => void }) {
  const kind = items[0] ? tastingFreeKind(items[0].sku) : null;
  const quota = kind ? CAFE_TASTING_FREE[kind] : 0;
  const usedFree = items.filter((item) => free.has(item.sku)).length;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {items.map((item) => {
        const checked = chosen.has(item.sku);
        const isFree = checked ? free.has(item.sku) : usedFree < quota;
        const box = checked
          ? isFree
            ? "border-[#A51C1C] bg-[#FBF3E6] ring-1 ring-[#A51C1C]"
            : "border-[#DDD3BF] bg-white ring-1 ring-[#A51C1C]"
          : "border-neutral-200 bg-white";
        return (
          <label key={item.sku} className={`flex items-center gap-3 rounded-xl border px-3 min-h-12 py-2 text-base cursor-pointer ${box}`}>
            <input type="checkbox" checked={checked} onChange={() => toggle(item.sku)} className="w-5 h-5 accent-[#A51C1C]" />
            <span className="flex-1">{item.name}</span>
            <span
              className={`shrink-0 text-sm tabular-nums whitespace-nowrap ${
                isFree ? (checked ? "font-semibold text-[#A51C1C]" : "text-[#A51C1C]") : checked ? "font-semibold text-[#2A2622]" : "text-neutral-500"
              }`}
            >
              {isFree ? "zdarma" : `+${CAFE_TASTING_PRICE_KC} Kč`}
            </span>
          </label>
        );
      })}
    </div>
  );
}

const samples = (n: number) => (n === 1 ? "vzorek" : n >= 2 && n <= 4 ? "vzorky" : "vzorků");

export type TastingBeginaOption = { sku: string; name: string; priceKc: number; /** chlazená doprava begina + vzorky; null = neznámá */ shippingKc?: number | null };

export default function CafeTastingForm({
  available,
  beginas = [],
  initialChosen = [],
  initialBegina = "",
}: {
  available: readonly string[];
  beginas?: readonly TastingBeginaOption[];
  /** jen pro náhled */ initialChosen?: readonly string[];
  initialBegina?: string;
}) {
  const { add } = useCart();
  const router = useRouter();
  const href = useEshopHref();
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(initialChosen));
  const [begina, setBegina] = useState<string>(initialBegina);
  const [error, setError] = useState<string | null>(null);
  const items = CAFE_TASTING_ITEMS.filter((item) => available.includes(item.sku));
  const beginaPrice = beginas.find((option) => option.sku === begina)?.priceKc ?? 0;
  const free = freeTastingSkus([...chosen]);
  const paidCount = chosen.size - free.size;
  const total = cafeTastingTotalKc([...chosen]) + beginaPrice;
  const beginaName = beginas.find((option) => option.sku === begina)?.name ?? null;
  const shippingKc = beginas.find((option) => option.sku === begina)?.shippingKc ?? null;

  function toggle(sku: string) {
    setError(null);
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(sku)) next.delete(sku);
      else next.add(sku);
      return next;
    });
  }

  function submit() {
    if (beginas.length > 0 && !begina) {
      setError(CAFE_TASTING_NEED_BEGINA_PICK);
      return;
    }
    if (chosen.size === 0) {
      setError(CAFE_TASTING_NEED_ITEM);
      return;
    }
    if (begina) add(begina, 1);
    for (const sku of chosen) add(sku, 1);
    router.push(href("/pokladna"));
  }

  return (
    <section id="ochutnavka" className="rounded-2xl border-2 border-[#DDD3BF] bg-[#FAF6EF] p-5 sm:p-6 flex flex-col gap-5 scroll-mt-24">
      <div>
        <h2 className="font-serif text-2xl text-[#2A2622]">{CAFE_TASTING_HEADING}</h2>
        <p className="mt-1 text-base text-neutral-700">{CAFE_TASTING_GIFT_TEXT}</p>
        <p className="mt-1 text-sm text-neutral-600">{CAFE_TASTING_ONCE_TEXT}</p>
      </div>
      {beginas.length > 0 && (
        <fieldset id="vyber-beginy" className="scroll-mt-24">
          <legend className="font-semibold text-base text-[#2A2622] mb-2">{CAFE_TASTING_BEGINA_HEADING}</legend>
          <select value={begina} onChange={(e) => { setBegina(e.target.value); setError(null); }} className={input}>
            <option value="">Vyberte beginu…</option>
            {beginas.map((option) => (
              <option key={option.sku} value={option.sku}>
                {formatPrice(option.priceKc)} – {option.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-neutral-600">{CAFE_TASTING_ELIGIBLE_TEXT} Další beginy si můžete přidat v košíku.</p>
        </fieldset>
      )}
      <p className="-mb-2 text-base text-neutral-700">{CAFE_TASTING_EXTRA_TEXT}</p>
      <fieldset>
        <legend className="font-semibold text-base text-[#2A2622] mb-2">{CAFE_TASTING_SOUPS_HEADING}</legend>
        <ItemList items={items.filter((item) => item.kind === "polevka")} chosen={chosen} free={free} toggle={toggle} />
      </fieldset>
      <fieldset>
        <legend className="font-semibold text-base text-[#2A2622] mb-2">{CAFE_TASTING_SYRUPS_HEADING}</legend>
        <ItemList items={items.filter((item) => item.kind === "sirup")} chosen={chosen} free={free} toggle={toggle} />
      </fieldset>
      {items.some((item) => item.kind === "svarak" || item.kind === "koktejl") && (
        <fieldset>
          <legend className="font-semibold text-base text-[#2A2622] mb-2">{CAFE_TASTING_MULLED_HEADING}</legend>
          <ItemList items={items.filter((item) => item.kind === "svarak" || item.kind === "koktejl")} chosen={chosen} free={free} toggle={toggle} />
        </fieldset>
      )}
      {items.some((item) => item.kind === "napoj") && (
        <fieldset>
          <legend className="font-semibold text-base text-[#2A2622] mb-2">{CAFE_TASTING_DRINKS_HEADING}</legend>
          <ItemList items={items.filter((item) => item.kind === "napoj")} chosen={chosen} free={free} toggle={toggle} />
        </fieldset>
      )}
      <p className="text-sm text-neutral-600">{CAFE_TASTING_OTHER_SAMPLES}</p>
      <div className="rounded-xl bg-white border border-[#EDE5D8] px-4 py-3" aria-live="polite">
        <ul className="flex flex-col gap-1 text-base">
          <li className="flex justify-between gap-3">
            <span>1 begina{beginaName ? ` – ${beginaName}` : " (vyberte nahoře)"}</span>
            <span className="tabular-nums whitespace-nowrap shrink-0">{formatKc(beginaPrice)}</span>
          </li>
          <li className="flex justify-between gap-3 text-[#A51C1C]">
            <span>{free.size} {samples(free.size)} zdarma</span>
            <span className="tabular-nums whitespace-nowrap shrink-0">0 Kč</span>
          </li>
          {paidCount > 0 && (
            <li className="flex justify-between gap-3">
              <span>{paidCount} {samples(paidCount)} navíc po {CAFE_TASTING_PRICE_KC} Kč</span>
              <span className="tabular-nums whitespace-nowrap shrink-0">{formatKc(paidCount * CAFE_TASTING_PRICE_KC)}</span>
            </li>
          )}
        </ul>
        {shippingKc != null ? (
          <>
            {/* 2. 12. 2026 (Lucie): zákazník má hned vidět, kolik zaplatí i s dopravou */}
            <p className="mt-1 flex items-baseline justify-between gap-3 text-base">
              <span>Chlazená doprava po celé ČR</span>
              <span className="tabular-nums whitespace-nowrap shrink-0">{formatKc(shippingKc)}</span>
            </p>
            <p className="mt-2 pt-2 border-t border-[#EDE5D8] flex items-baseline justify-between gap-3 text-lg">
              <span className="font-semibold">Celkem s dopravou</span>
              <strong className="tabular-nums whitespace-nowrap shrink-0">{formatKc(total + shippingKc)}</strong>
            </p>
            <p className="mt-1 text-sm text-neutral-600">Při osobním odběru ve Viticích u Kolína doprava odpadá: {formatKc(total)}.</p>
          </>
        ) : (
          <>
            <p className="mt-2 pt-2 border-t border-[#EDE5D8] flex items-baseline justify-between gap-3 text-lg">
              <span className="font-semibold">Celkem bez dopravy</span>
              <strong className="tabular-nums whitespace-nowrap shrink-0">{formatKc(total)}</strong>
            </p>
            <p className="mt-1 text-sm text-neutral-600">{CAFE_TASTING_DELIVERY}</p>
          </>
        )}
        {CAFE_TASTING_CREDIT_ENABLED && <p className="mt-1 text-sm font-medium text-[#2A2622]">{CAFE_TASTING_CREDIT_TEXT}</p>}
      </div>
      {error && (
        <p role="alert" className="text-base font-medium text-[#A51C1C]">
          {error}
        </p>
      )}
      <button type="button" onClick={submit} className="self-stretch sm:self-start rounded-lg bg-[#A51C1C] hover:bg-[#8C1717] text-white font-semibold px-6 h-12 text-base">
        Pokračovat k objednávce
      </button>

    </section>
  );
}
