"use client";

import ShopLink from "./ShopLink";
import { cartItemCount, resolveCartLines } from "@/lib/eshop/cart";
import { useCatalog } from "./CatalogProvider";
import { useCart } from "./useCart";

// Lišta „V košíku … K objednávce →“ dole na stránce kategorie (29. 11. 2026,
// Lucie – rychlý nákup pro stálé kavárny): po přidání nemusí hledat košík.
// Prázdný košík = nic se neukazuje.
const kc = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

export default function CartQuickBar() {
  const { cart } = useCart();
  const catalog = useCatalog();
  const lines = resolveCartLines(cart, catalog);
  const count = cartItemCount(lines);
  if (count === 0) return null;
  const total = lines.reduce((sum, l) => sum + l.lineTotalKc, 0);
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DDD3BF] bg-white/95 backdrop-blur px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-2px_8px_rgba(60,40,20,0.10)]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <ShopLink href="/kosik" className="text-base text-[#2A2622]">
            V košíku: <strong>{count} ks</strong> · {kc.format(total)} Kč
          </ShopLink>
          <ShopLink href="/pokladna" className="rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-5 py-2.5 text-base font-semibold text-white whitespace-nowrap">
            K objednávce →
          </ShopLink>
        </div>
      </div>
    </>
  );
}
