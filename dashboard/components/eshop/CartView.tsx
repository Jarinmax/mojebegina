"use client";

import { couponDisplayName, PARTNER_CODE } from "@/lib/eshop/coupons";
import { VAT_NOTE } from "@/lib/eshop/cafePage";
import ShopLink from "./ShopLink";
import { Trash, X } from "lucide-react";
import { resolveCartLines } from "@/lib/eshop/cart";
import { choiceLine, isSetSku } from "@/lib/eshop/tastingSet";
import { CAFE_TASTING_BEGINA_REMOVED, CAFE_TASTING_ONCE_TEXT, cartHasCafeTasting, cartHasTastingBegina, isCafeTasting } from "@/lib/eshop/cafeTasting";
import { isOrderable, NOT_ORDERABLE_NOTICE } from "@/lib/eshop/productRules";
import { useCatalog } from "./CatalogProvider";
import { formatKc, formatPrice } from "@/lib/format";
import ProductImage from "./ProductImage";
import QuantityStepper from "./QuantityStepper";
import { useCart, useHydrated } from "./useCart";
import PendingOrderNotice from "./PendingOrderNotice";
import CouponBox from "./CouponBox";
import { useCoupons } from "./useCoupons";
import { cartShippingHint, cartSoupPortion } from "@/lib/eshop/shippingHint";
import { useState } from "react";
import { BOX_PRICE_KC, boxesFromSelection, isBoxEligible } from "@/lib/eshop/boxOption";
import { SYRUP_BOX_INCLUDED_NOTE, isSyrup3l } from "@/lib/eshop/zasilkovna";
import { useCartBoxes } from "./useCartBoxes";
import CartSamplePicker from "./CartSamplePicker";

export default function CartView({ weightShipping = false, zasilkovna = false }: { weightShipping?: boolean; zasilkovna?: boolean }) {
  const { cart, add, setQuantity, clear } = useCart();
  const boxes = useCartBoxes();
  const [confirmClear, setConfirmClear] = useState(false);
  const catalog = useCatalog();
  const hydrated = useHydrated();
  const coupons = useCoupons(cart);

  if (!hydrated) {
    return <p className="text-sm text-neutral-500">Načítám košík…</p>;
  }

  const lines = resolveCartLines(cart, catalog);
  // vzorky bez beginy v akci → upozornit (pricing.ts je přepočítá / odmítne)
  const tastingInCart = cartHasCafeTasting(cart);
  const tastingWithoutBegina = tastingInCart && !cartHasTastingBegina(cart.map((line) => line.sku), (sku) => catalog.getVariant(sku));

  if (lines.length === 0) {
    return (
      <>
      <PendingOrderNotice />
      <div className="border border-dashed border-neutral-300 rounded-2xl p-8 text-center">
        <p className="text-neutral-600 mb-4">Košík je prázdný.</p>
        <ShopLink
          href="/"
          className="inline-flex bg-begina-primary-900 text-white text-sm font-medium rounded-lg px-4 py-2.5"
        >
          Prohlédnout nabídku
        </ShopLink>
      </div>
      </>
    );
  }

  const goodsKc = lines.reduce((sum, line) => sum + line.lineTotalKc, 0);
  const boxesCount = boxesFromSelection(lines, boxes.boxed);
  const boxesKc = boxesCount * BOX_PRICE_KC;
  const subtotalKc = goodsKc + boxesKc;
  // Produkt mohl do košíku přijít dřív, než se zablokoval (neověřené alergeny).
  const blocked = lines.some((line) => !isOrderable(line.product));
  const shippingHint = coupons.preview.freeShipping ? null : cartShippingHint(lines, { weightMode: weightShipping, zasilkovna, boxes: boxesCount });

  return (
    <>
    <PendingOrderNotice />
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_20rem] gap-6 lg:gap-10 items-start">
      <div>
      {tastingWithoutBegina && (
        <p role="alert" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{CAFE_TASTING_BEGINA_REMOVED}</p>
      )}
      <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
        {lines.map((line) => (
          <li key={line.sku} className="py-4 flex gap-3 sm:gap-4">
            <ProductImage name={line.product.name} src={line.product.image} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  {isCafeTasting(line.product) ? (
                    <p className="font-medium">Vzorek – {line.variant.label}</p>
                  ) : (
                    <>
                      <ShopLink
                        href={`/produkt/${line.product.slug}`}
                        className="font-medium hover:underline underline-offset-2"
                      >
                        {line.product.name}
                      </ShopLink>
                      {line.variant.label && <p className="text-xs text-neutral-500">{line.variant.label}</p>}
                    </>
                  )}
                  {choiceLine(line.sku) && <p className="text-xs text-neutral-700 mt-0.5">{choiceLine(line.sku)}</p>}
                </div>
                {line.lineTotalKc === 0 && line.variant.priceKc > 0 ? (
                  <p className="shrink-0 self-start rounded-full bg-[#A51C1C] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">Zdarma</p>
                ) : tastingWithoutBegina && isCafeTasting(line.product) ? null : (
                  /* Muse + Lucie 12. 12. 2026: bez beginy u vzorků žádná cena */
                  <p className="font-medium tabular-nums shrink-0">{formatKc(line.lineTotalKc)}</p>
                )}
              </div>
              {line.lineTotalKc === 0 && line.variant.priceKc > 0 ? (
                <p className="text-xs font-semibold text-[#A51C1C] mt-0.5">Dárek k první begině</p>
              ) : isCafeTasting(line.product) ? (
                <p className="text-xs text-neutral-500 mt-0.5">Vzorek navíc</p>
              ) : (
                <p className="text-xs text-neutral-500 mt-0.5">{formatPrice(line.variant.priceKc)} / ks</p>
              )}
              {!isOrderable(line.product) && (
                <p className="text-xs text-begina-accent-900 mt-1" role="alert">
                  {NOT_ORDERABLE_NOTICE} Odeberte ho prosím z košíku.
                </p>
              )}
              {isSyrup3l(line.product, line.variant) && (
                <p className="mt-2 flex items-center gap-2 text-sm text-neutral-600">📦 {SYRUP_BOX_INCLUDED_NOTE}</p>
              )}
              {isBoxEligible(line.product, line.variant) && (
                <label className="mt-2 flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={boxes.boxed.includes(line.sku)}
                    onChange={(e) => boxes.toggle(line.sku, e.target.checked)}
                    className="w-4 h-4 accent-[#A51C1C]"
                  />
                  <span>
                    Zabalit do kartonové krabice{" "}
                    <span className="text-neutral-500">
                      +{formatPrice(BOX_PRICE_KC)}{line.quantity > 1 ? ` / ks (${formatPrice(BOX_PRICE_KC * line.quantity)})` : ""}
                    </span>
                  </span>
                </label>
              )}
              <div className="mt-2 flex items-center gap-3">
                {isSetSku(line.sku) ? (
                  // set: bez +/− (každý sirup jen jednou; Lucie 26. 11. 2026)
                  line.quantity > 1 ? <span className="text-sm tabular-nums">{line.quantity} ×</span> : null
                ) : (
                  <QuantityStepper
                    value={line.quantity}
                    onChange={(value) => setQuantity(line.sku, value)}
                    label={`Množství – ${line.name}`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setQuantity(line.sku, 0)}
                  className="text-neutral-400 hover:text-begina-accent-700 p-1"
                  aria-label={`Odebrat ${line.name}`}
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {cartHasTastingBegina(cart.map((line) => line.sku), (sku) => catalog.getVariant(sku)) && (
        <CartSamplePicker
          skus={cart.map((line) => line.sku)}
          isAvailable={(sku) => {
            const found = catalog.getVariant(sku);
            return !!found && found.variant.soldOut !== true;
          }}
          add={(sku) => add(sku, 1)}
          remove={(sku) => setQuantity(sku, 0)}
        />
      )}
      {tastingInCart && !tastingWithoutBegina && <p className="mt-2 text-xs text-neutral-600">{CAFE_TASTING_ONCE_TEXT}</p>}
      </div>

      <aside className="bg-begina-primary-50 border border-neutral-200 rounded-2xl p-5">
        {/* Re-audit Muse 12. 12. 2026: jen vzorky bez beginy → žádná částka, kterou nejde zaplatit */}
        {!tastingWithoutBegina && (<>
        {boxesCount > 0 && (
          <>
            <div className="flex justify-between text-sm mb-1.5">
              <span className="text-neutral-600">Zboží</span>
              <span className="tabular-nums">{formatKc(goodsKc)}</span>
            </div>
            <div className="flex justify-between text-sm mb-1.5">
              <span className="text-neutral-600">Kartonová krabice ({boxesCount}×)</span>
              <span className="tabular-nums">{formatKc(boxesKc)}</span>
            </div>
          </>
        )}
        {/* 8. 12. 2026 (Lucie): přehlednější souhrn – každá sleva jednou, cena s dopravou, doprava na jeden řádek */}
        <div className="flex justify-between text-sm">
          <span className="text-neutral-600">Mezisoučet</span>
          <span className="font-medium tabular-nums">{formatKc(subtotalKc)}</span>
        </div>
        {coupons.preview.applied
          .filter((a) => a.discountKc > 0)
          .map((a) => (
            <div key={a.code} className="flex justify-between items-center gap-2 text-sm mt-1.5">
              <span className="text-neutral-600 min-w-0">{couponDisplayName(a)}</span>
              <span className="flex items-center gap-1 shrink-0">
                <span className="font-medium tabular-nums">−{formatKc(a.discountKc)}</span>
                {a.code !== PARTNER_CODE && (
                  <button type="button" onClick={() => coupons.remove(a.code)} className="p-1 text-neutral-400 hover:text-[#A51C1C]" aria-label={`Odebrat ${couponDisplayName(a)}`}>
                    <X aria-hidden="true" className="w-3.5 h-3.5" />
                  </button>
                )}
              </span>
            </div>
          ))}
        {(() => {
          const goodsAfter = subtotalKc - coupons.preview.discountKc;
          const freeShip = coupons.preview.freeShipping;
          const ship = freeShip ? 0 : shippingHint?.shippingKc ?? null;
          return (
            <>
              <div className="flex justify-between text-sm mt-1.5">
                <span className="text-neutral-600">{shippingHint?.shippingFrom ? "Doprava od" : "Chlazená doprava"}</span>
                <span className="font-medium tabular-nums">{freeShip ? "zdarma" : ship !== null ? formatKc(ship) : "v dalším kroku"}</span>
              </div>
              <div className="flex justify-between items-baseline mt-2 pt-2 border-t border-neutral-200">
                <span className="font-semibold">{ship !== null ? "Celkem s dopravou" : "Celkem za zboží"}</span>
                <span className="text-lg font-semibold tabular-nums">{formatKc(goodsAfter + (ship ?? 0))}</span>
              </div>
              {(() => {
                const portion = ship !== null ? cartSoupPortion(lines, goodsAfter + ship) : null;
                return portion ? (
                  <p className="mt-1 text-sm text-[#2A2622]">
                    {portion.portions} porcí po 250 ml – porce vychází na <strong className="tabular-nums">{portion.perPortionKc.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}&nbsp;Kč</strong> včetně dopravy.
                  </p>
                ) : null;
              })()}
              {shippingHint?.boxWarning && (
                <p className="mt-1 rounded-md bg-amber-50 border border-amber-300 px-2 py-1 text-xs text-amber-900">{shippingHint.boxWarning}</p>
              )}
              <p className="mt-1 text-xs text-neutral-500">
                {shippingHint?.fitsMore ? `${shippingHint.fitsMore} ` : ""}Osobní odběr ve Viticích zdarma.{" "}
                <ShopLink href="/doprava" className="underline underline-offset-2">Ceník dopravy</ShopLink>
              </p>
              {/* 5. 12. 2026 (Lucie): DPH i v košíku */}
              <p className="mt-1 text-xs text-neutral-500">{VAT_NOTE}</p>
            </>
          );
        })()}
        <CouponBox coupons={coupons} codeEntry="link" appliedInSummary className="mt-3" />
        </>)}
        {/* Lucie 12. 12. 2026: samotné vzorky bez beginy nejdou objednat – tlačítko schovat */}
        {blocked || tastingWithoutBegina ? (
          <p className="mt-5 text-sm text-begina-accent-900 bg-begina-accent-100 rounded-lg px-3 py-2">
            {blocked ? "Košík obsahuje produkt, který zatím nelze objednat. Odeberte ho prosím." : "Vzorky objednáte jen spolu s beginou 3 l (kromě čajů). Přidejte si prosím beginu."}
          </p>
        ) : (
          <ShopLink
            href="/pokladna"
            className="mt-5 w-full flex items-center justify-center bg-[#A51C1C] hover:bg-[#8A1616] text-white text-sm font-medium rounded-lg h-11"
          >
            Pokračovat k objednávce
          </ShopLink>
        )}
        <ShopLink href="/" className="mt-3 block text-center text-sm text-neutral-600 hover:underline">
          Pokračovat v nákupu
        </ShopLink>
      {/* 22. 11. 2026 (Lucie): vysypat košík a začít znovu */}
      <div className="mt-4 pt-3 border-t border-neutral-200 flex items-center justify-center gap-3 text-xs">
        {confirmClear ? (
          <>
            <span className="text-neutral-700">Opravdu odebrat vše z košíku?</span>
            <button
              type="button"
              onClick={() => { clear(); boxes.clear(); setConfirmClear(false); }}
              className="rounded-lg bg-[#A51C1C] text-white font-medium px-3 h-9"
            >
              Ano, vyprázdnit
            </button>
            <button type="button" onClick={() => setConfirmClear(false)} className="text-neutral-600 underline underline-offset-2">
              Ne
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 text-neutral-600 hover:text-[#A51C1C] underline underline-offset-2"
          >
            <Trash className="w-3.5 h-3.5" /> Vyprázdnit košík
          </button>
        )}
      </div>
      </aside>
    </div>
    </>
  );
}
