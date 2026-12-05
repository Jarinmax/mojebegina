"use client";

import { useState } from "react";
import { CAFE_TASTING_ITEMS, CAFE_TASTING_ONCE_TEXT, freeTastingSkus, isCafeTastingSku } from "@/lib/eshop/cafeTasting";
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
  const items = CAFE_TASTING_ITEMS.filter((item) => (item.kind === "polevka" || item.kind === "sirup") && isAvailable(item.sku));
  const done = free.size >= 4;
  const toggle = (sku: string) => (chosen.has(sku) ? remove(sku) : add(sku));
  // 5. 12. 2026 (Lucie): v košíku nejdřív zboží, výběr vzorků sbalený do jednoho řádku
  // (rozbalený seznam 13 vzorků dělal z košíku na mobilu 4 obrazovky).
  const [open, setOpen] = useState(() => typeof window !== "undefined" && window.location.hash === "#vzorky-zdarma");
  if (!open) {
    return (
      <section id="vzorky-zdarma" className="mt-4 rounded-2xl border-2 border-[#A51C1C] bg-[#FBF3E6] p-4 flex items-center gap-3 scroll-mt-24">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[15px] text-[#2A2622]">{done ? "✓ 4 vzorky zdarma jsou v košíku" : "🎁 K první begině 4 vzorky zdarma"}</p>
          <p className="text-xs text-neutral-600 mt-0.5">{done ? "Vzorky můžete ještě změnit." : `2 polévky a 2 sirupy · vybráno ${free.size} ze 4`}</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-lg bg-[#A51C1C] text-white text-sm font-semibold px-3.5 h-10">
          {done ? "Změnit" : "Vybrat"}
        </button>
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
      </div>
      <fieldset>
        <legend className="font-semibold text-base text-[#2A2622] mb-2">Vzorky polévek 200 ml – 2 zdarma</legend>
        <ItemList items={items.filter((item) => item.kind === "polevka")} chosen={chosen} free={free} toggle={toggle} />
      </fieldset>
      <fieldset>
        <legend className="font-semibold text-base text-[#2A2622] mb-2">Vzorky sirupů 100 ml – 2 zdarma</legend>
        <ItemList items={items.filter((item) => item.kind === "sirup")} chosen={chosen} free={free} toggle={toggle} />
      </fieldset>
      <button type="button" onClick={() => setOpen(false)} className="self-stretch h-11 rounded-lg border border-[#A51C1C] text-[#A51C1C] text-sm font-semibold bg-white">
        {done ? "Hotovo – sbalit" : "Sbalit"}
      </button>
    </section>
  );
}
