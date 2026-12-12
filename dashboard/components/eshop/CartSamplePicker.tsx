"use client";

import { useState } from "react";
import { CAFE_TASTING_ITEMS, CAFE_TASTING_ONCE_TEXT, CAFE_TASTING_REPEAT_TEXT, freeTastingSkus, isCafeTastingSku } from "@/lib/eshop/cafeTasting";
import { ItemList } from "./CafeTastingForm";

// 2. 12. 2026 (Lucie): obchodníci nenašli, jak k první begině přidat vzorky zdarma.
// Výběr vzorků je teď přímo v košíku, jakmile je v něm begina 3 l zařazená do akce.
export default function CartSamplePicker({
  skus,
  isAvailable,
  add,
  remove,
}: {
  skus: readonly string[];
  isAvailable: (sku: string) => boolean;
  add: (sku: string) => void;
  remove: (sku: string) => void;
}) {
  const chosen = new Set(skus.filter(isCafeTastingSku));
  const free = freeTastingSkus([...chosen]);
  const allItems = CAFE_TASTING_ITEMS.filter((item) => isAvailable(item.sku));
  const items = allItems.filter((item) => item.kind === "polevka" || item.kind === "sirup");
  // Lucie 12. 12. 2026: i vzorky koktejlů a ovocných nápojů, po 49 Kč
  const cocktails = allItems.filter((item) => item.kind === "svarak" || item.kind === "koktejl");
  const drinks = allItems.filter((item) => item.kind === "napoj");
  const done = free.size >= 4;
  const toggle = (sku: string) => (chosen.has(sku) ? remove(sku) : add(sku));
  // 5. 12. 2026 (Lucie): v košíku nejdřív zboží, výběr vzorků sbalený do jednoho řádku
  // (rozbalený seznam 13 vzorků dělal z košíku na mobilu 4 obrazovky).
  const [open, setOpen] = useState(() => typeof window !== "undefined" && window.location.hash === "#vzorky-zdarma");
  // 12. 12. 2026 (Lucie, audit Muse): možnost „Vzorky nechci“ – odebere vybrané vzorky a lištu zmenší.
  const [declined, setDeclined] = useState(() => readDeclined());
  const decline = () => {
    chosen.forEach((sku) => remove(sku));
    setDeclined(true);
    setOpen(false);
    writeDeclined(true);
  };
  const undecline = () => {
    setDeclined(false);
    setOpen(true);
    writeDeclined(false);
  };
  if (declined && chosen.size === 0) {
    return (
      <p id="vzorky-zdarma" className="mt-4 text-sm text-neutral-600 scroll-mt-24">
        Vzorky zdarma nechcete.{" "}
        <button type="button" onClick={undecline} className="underline underline-offset-2 text-[#A51C1C] font-semibold">Přesto vybrat</button>
      </p>
    );
  }
  if (!open) {
    return (
      <section id="vzorky-zdarma" className="mt-4 rounded-2xl border-2 border-[#A51C1C] bg-[#FBF3E6] p-4 flex items-center gap-3 scroll-mt-24">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[15px] text-[#2A2622]">{done ? "✓ 4 vzorky zdarma jsou v košíku" : "🎁 K první begině 4 vzorky zdarma"}</p>
          <p className="text-xs text-neutral-600 mt-0.5">{done ? "Vzorky můžete ještě změnit." : `2 polévky a 2 sirupy · vybráno ${free.size} ze 4`}</p>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1">
          <button type="button" onClick={() => setOpen(true)} className="rounded-lg bg-[#A51C1C] text-white text-sm font-semibold px-3.5 h-10">
            {done ? "Změnit" : "Vybrat"}
          </button>
          <button type="button" onClick={decline} className="text-xs text-neutral-600 underline underline-offset-2 py-1">Vzorky nechci</button>
        </div>
      </section>
    );
  }
  return (
    <section id="vzorky-zdarma" className="mt-4 rounded-2xl border-2 border-[#A51C1C] bg-[#FBF3E6] p-4 sm:p-5 flex flex-col gap-4 scroll-mt-24">
      <div>
        <h2 className="font-serif text-xl sm:text-2xl text-[#2A2622]">
          {done ? "✓ Čtyři vzorky zdarma jsou v košíku" : "🎁 K první begině čtyři vzorky zdarma"}
        </h2>
        <p className="mt-1 text-base text-neutral-700">
          {done ? "Vzorky můžete ještě změnit." : "Zaškrtněte 2 polévky a 2 sirupy, přibalíme je k objednávce."}
        </p>
        <p className="mt-1 text-sm text-neutral-600">{CAFE_TASTING_ONCE_TEXT}</p>
        <p className="mt-1 text-sm text-neutral-600">{CAFE_TASTING_REPEAT_TEXT}</p>
      </div>
      <fieldset>
        <legend className="font-semibold text-base text-[#2A2622] mb-2">Vzorky polévek 200 ml – 2 zdarma</legend>
        <ItemList items={items.filter((item) => item.kind === "polevka")} chosen={chosen} free={free} toggle={toggle} />
      </fieldset>
      <fieldset>
        <legend className="font-semibold text-base text-[#2A2622] mb-2">Vzorky sirupů 100 ml – 2 zdarma</legend>
        <ItemList items={items.filter((item) => item.kind === "sirup")} chosen={chosen} free={free} toggle={toggle} />
      </fieldset>
      {cocktails.length > 0 && (
        <fieldset>
          <legend className="font-semibold text-base text-[#2A2622] mb-2">Vzorky koktejlů 200 ml – po 49 Kč (18+)</legend>
          <ItemList items={cocktails} chosen={chosen} free={free} toggle={toggle} />
        </fieldset>
      )}
      {drinks.length > 0 && (
        <fieldset>
          <legend className="font-semibold text-base text-[#2A2622] mb-2">Vzorky ovocných nápojů 200 ml – po 49 Kč</legend>
          <ItemList items={drinks} chosen={chosen} free={free} toggle={toggle} />
        </fieldset>
      )}
      <button type="button" onClick={() => setOpen(false)} className="self-stretch h-11 rounded-lg border border-[#A51C1C] text-[#A51C1C] text-sm font-semibold bg-white">
        {done ? "Hotovo – sbalit" : "Sbalit"}
      </button>
      <button type="button" onClick={decline} className="self-center text-sm text-neutral-600 underline underline-offset-2 py-1">Vzorky nechci</button>
    </section>
  );
}

const DECLINED_KEY = "begina-vzorky-nechci";
function readDeclined(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(DECLINED_KEY) === "1";
  } catch {
    return false;
  }
}
function writeDeclined(value: boolean) {
  try {
    if (value) window.localStorage.setItem(DECLINED_KEY, "1");
    else window.localStorage.removeItem(DECLINED_KEY);
  } catch {
    // úložiště nedostupné – volba platí jen do obnovení stránky
  }
}
