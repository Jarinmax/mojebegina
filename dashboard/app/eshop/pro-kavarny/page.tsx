import { applyFuelSurchargeFromDb } from "@/lib/eshop/fuelSurchargeServer";
import { coldShippingPrice } from "@/lib/eshop/shippingRates";
import type { Metadata } from "next";
import { pageShareMeta } from "@/lib/eshop/shareMeta";
import Image from "next/image";
import CafeBenefits from "@/components/eshop/CafeBenefits";
import PortionPriceTable from "@/components/eshop/PortionPriceTable";
import { SYRUP_PRICE_KC, soupPortionRows, syrupDrinkRows, syrupExampleLine } from "@/lib/eshop/landingPages";
import { isTastingBegina } from "@/lib/eshop/cafeTasting";
import ShopLink from "@/components/eshop/ShopLink";
import { getCatalog } from "@/lib/eshop/catalogServer";
import { HOME_CATEGORIES } from "@/lib/eshop/homeNav";
import {
  CAFE_ALCOHOL_NOTE,
  CAFE_ALCOHOL_SLUG,
  CAFE_COMING_SOON,
  CAFE_CATEGORY_SLUGS,
  CAFE_DESCRIPTION,
  CAFE_PATH,
  CAFE_PRICE_NOTE,
  CAFE_STEPS,
  CAFE_HOW_TO_ORDER,
  CAFE_TITLE,
  VAT_NOTE,
  CAFE_OFFER, CAFE_FAQ, CAFE_FAQ_ALL, CAFE_FAQ_TITLE } from "@/lib/eshop/cafePage";
import CafeForm from "./CafeForm";
import CafeVideos from "@/components/eshop/CafeVideos";
import CafeStickyContact from "@/components/eshop/CafeStickyContact";
import { OPERATOR } from "@/lib/eshop/operator";
import { faqJsonLd, jsonLd } from "@/lib/eshop/seo";
import RegularOrderLinks from "@/components/eshop/RegularOrderLinks";

const CAFE_HEADER_POINTS = [
  "Chlazeně po celé ČR",
  "Natočíte jen objednanou porci",
  "Po otevření: polévky a čaje 14 dní, sirupy 3 měsíce",
] as const;
import { CAFE_PRAISE_POINTS, CAFE_PRAISE_TITLE, CAFE_PRAISE_VENUES_TITLE, HOME_VENUES } from "@/lib/eshop/homeContent";
import CafeTastingForm from "@/components/eshop/CafeTastingForm";
import CafeStartCards from "@/components/eshop/CafeStartCards";
import SoupToGoBanner from "@/components/eshop/SoupToGoBanner";
import { startCardOffers } from "@/lib/eshop/startOffers";
import { CAFE_CALLBACK_TEXT, CAFE_TASTING_FORM_HEADING, isCafeTasting, isCafeTastingSku } from "@/lib/eshop/cafeTasting";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: CAFE_TITLE,
  description: CAFE_DESCRIPTION,
  alternates: { canonical: CAFE_PATH },
  ...pageShareMeta(CAFE_TITLE, CAFE_DESCRIPTION, CAFE_PATH),
};

// Stránka pro provozy (zadání Lucie 18. 11. 2026). Texty: lib/eshop/cafePage.ts.
export default async function Page() {
  await applyFuelSurchargeFromDb();
  const catalog = await getCatalog().catch(() => null);
  const present = new Set((catalog?.categories ?? []).map((c) => c.slug));
  // kategorie bez jediného výrobku (zatím zmrzliny) se ukáže jako „Připravujeme“ a nikam neodkazuje
  const stocked = new Set((catalog?.products ?? []).map((p) => p.category));
  // druhá věta podnadpisu na počítači celá na nový řádek (Lucie 18. 11. 2026)
  // balení ochutnávky, která jsou v katalogu (produkt je v katalogu jen po spuštění / v náhledu)
  const tastingSkus = (catalog?.products.find(isCafeTasting)?.variants ?? []).map((variant) => variant.sku).filter(isCafeTastingSku);
  // beginy, ke kterým jdou vzorky zdarma (polévky, sirupy, koktejly 3 l)
  const beginas = (catalog?.products ?? []).flatMap((product) =>
    product.variants
      .filter((variant) => variant.soldOut !== true && isTastingBegina(product, variant))
      .map((variant) => {
        // 2. 12. 2026 (Lucie): v souhrnu ukázat i chlazenou dopravu (begina + 4 vzorky ≈ 0,7 kg) – stejný ceník jako košík
        const quote = coldShippingPrice((variant.weightGrams ?? 3000) + 700);
        return { sku: variant.sku, name: `${product.name} 3 l`, priceKc: variant.priceKc, shippingKc: quote.ok ? quote.priceKc : null };
      })
  );
  // Ochutnávka polévek 3 × 450 ml (24. 11. 2026): cena a chlazená doprava pro její hmotnost
  // a set sirupů (cena tak, jak ji vidí zákazník) – stejný výpočet jako na Nakupuji domů
  const { soupPack: soupPackOffer, syrupSet, begina: beginaOffer } = startCardOffers(catalog?.products ?? []);
  // 30. 11. 2026 (Jarin): kategorie bez zboží (zmrzliny) se nevypisuje vůbec — stejně jako v menu
  const categories = CAFE_CATEGORY_SLUGS.flatMap((slug) => HOME_CATEGORIES.filter((c) => c.slug === slug && present.has(slug) && stocked.has(slug)));
  return (
    <article className="max-w-5xl mx-auto px-4 pt-5 pb-8 sm:pt-6 sm:pb-12 flex flex-col gap-10 sm:gap-14 text-[#2A2622]">


      {/* 28. 11. 2026 22:33 (Lucie): video + karty (první begina, ochutnávky) vedle sebe, vše na první obrazovce */}
      <CafeVideos
        intro={
          <header className="text-center md:text-right">
            <h1 className="font-serif text-2xl sm:text-[1.75rem] leading-tight">{CAFE_TITLE}</h1>
            <ul className="mt-2 flex flex-col gap-1 text-sm sm:text-base text-neutral-700 items-center md:items-end">
              {CAFE_HEADER_POINTS.map((point) => (
                <li key={point} className="block">
                  {/* fajfka jako součást textu – při zalomení zůstane u prvního slova (Lucie 29. 11.) */}
                  <span className="text-[#2A2622] font-semibold mr-1.5" aria-hidden="true">✓</span>
                  {point}
                </li>
              ))}
            </ul>
          </header>
        }
      >
        <CafeStartCards soupPack={soupPackOffer} syrupSet={syrupSet} begina={beginaOffer} compact className="" />
      </CafeVideos>

      {/* 29. 11. 2026 (nápad Lucie): stálé kavárny vzorky nepotřebují – rovnou k nákupu */}
      <RegularOrderLinks className="-mt-4 sm:-mt-8 text-center rounded-xl bg-[#FAF6EF] px-4 py-3" />

      {/* 2. 12. 2026 (Lucie): polévka s sebou hned pod kartami s ochutnávkami (dřív až pod cenami, byla schovaná) */}
      <div className="max-w-3xl mx-auto w-full"><SoupToGoBanner perPortionKc={soupPortionRows([5])[0].perPortionKc} /></div>

      {/* Ceny porcí s dopravou (22. 11. 2026); nabídka první beginy a ochutnávek je od 24. 11. v kartách nad tím */}
      <section id="ceny" className="max-w-3xl mx-auto w-full rounded-2xl border-2 border-[#DDD3BF] bg-[#FAF6EF] p-5 sm:p-6 flex flex-col gap-4 scroll-mt-24">
        <h2 className="font-serif text-xl sm:text-2xl text-[#2A2622]">Kolik stojí porce polévky včetně dopravy?</h2>
        <PortionPriceTable rows={soupPortionRows()} />
        <p className="text-sm text-neutral-600">{CAFE_OFFER.tableNote}</p>
        {/* 22. 11. 2026 (Lucie): i sirupy — kolik vyjde jeden nápoj s dopravou */}
        <h3 className="mt-2 font-serif text-xl text-[#2A2622]">Kolik stojí nápoj ze sirupu včetně dopravy?</h3>
        <PortionPriceTable rows={syrupDrinkRows()} kind="syrup" />
        <p className="text-sm font-medium text-neutral-800">{syrupExampleLine()}</p>
        <p className="text-sm text-neutral-600">Nejlevnější begina sirupu 3 l za {SYRUP_PRICE_KC} Kč, bez slevy. Nápoj = 20 ml sirupu doplněných vodou na 200 ml. Doprava podle hmotnosti zásilky.</p>
        <a href="#napiste-nam" className="self-start inline-flex items-center justify-center rounded-lg border-2 border-[#A51C1C] text-[#A51C1C] hover:bg-white font-semibold px-6 h-12 text-base">
          {CAFE_OFFER.callButton}
        </a>
      </section>


      <section aria-label="Výhody pro provoz">
        <CafeBenefits />
      </section>

      {/* 28. 11. 2026 večer (Lucie): proč si Beginu kavárny chválí + kavárny se souhlasem (z úvodu přesunuto sem) */}
      <section id="kavarny-chvali" className="max-w-2xl mx-auto w-full scroll-mt-24">
        <h2 className="font-serif text-2xl sm:text-3xl text-center mb-4">{CAFE_PRAISE_TITLE}</h2>
        <ul className="flex flex-col gap-2 text-base text-[#2A2622]">
          {CAFE_PRAISE_POINTS.map((point) => (
            <li key={point} className="flex gap-2"><span className="text-[#2A2622]" aria-hidden="true">✓</span>{point}</li>
          ))}
        </ul>
        {HOME_VENUES.length > 0 && (
          <>
            <h3 id="vsechny-podniky" className="mt-6 scroll-mt-24 text-sm uppercase tracking-[0.12em] text-neutral-600">{CAFE_PRAISE_VENUES_TITLE}</h3>
            {/* 30. 11. 2026 (Lucie): kartičky jako na úvodní stránce místo řádků */}
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HOME_VENUES.map((v) => (
                <li key={v.name} className="rounded-xl bg-white border border-[#E3D9C9] px-4 py-3">
                  <span className="block font-serif text-lg leading-tight text-[#2A2622]">{v.name}</span>
                  {v.city && <span className="mt-0.5 block text-sm text-neutral-600">{v.city}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {categories.length > 0 && (
        <section>
          <h2 className="font-serif text-2xl sm:text-3xl text-center mb-5">Co dodáváme</h2>
          <ul className={`grid grid-cols-3 ${categories.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-6"} gap-3 max-w-3xl mx-auto`}>
            {categories.map((category) => {
              const box = "h-full rounded-xl border border-[#EDE5D8] bg-white p-2.5 flex flex-col items-center gap-1 text-center";
              const icon = category.icon && category.iconSize && (
                <Image src={category.icon} alt="" width={category.iconSize[0]} height={category.iconSize[1]} className="h-12 w-auto" />
              );
              return (
                <li key={category.slug}>
                  {stocked.has(category.slug) ? (
                    <ShopLink href={`/kategorie/${category.slug}`} className={`${box} hover:border-[#A51C1C] transition-colors`}>
                      {icon}
                      <span className="text-base font-medium underline underline-offset-4">{category.menuLabel}</span>
                      {category.slug === CAFE_ALCOHOL_SLUG && <span className="text-sm text-neutral-600">{CAFE_ALCOHOL_NOTE}</span>}
                    </ShopLink>
                  ) : (
                    <div className={box}>
                      {icon}
                      <span className="text-base font-medium">{category.menuLabel}</span>
                      <span className="text-sm text-neutral-600">{CAFE_COMING_SOON}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="max-w-2xl mx-auto w-full">
        <h2 className="font-serif text-2xl sm:text-3xl text-center mb-5">Jak spolupráce funguje</h2>
        <ol className="flex flex-col gap-5">
          {CAFE_STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex-none w-9 h-9 rounded-full bg-[#A51C1C] text-white font-semibold flex items-center justify-center">{i + 1}</span>
              <div>
                <h3 className="font-semibold text-lg">{step.title}</h3>
                <p className="text-base leading-normal text-neutral-700">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 29. 11. 2026 (Lucie, audit TOP 5): faktura, platba, doprava a opakované objednávky na jednom místě */}
      <section id="jak-objednat" className="max-w-2xl mx-auto w-full rounded-2xl border border-[#DDD3BF] bg-[#FAF6EF] p-5 sm:p-6 scroll-mt-24">
        <h2 className="font-serif text-2xl sm:text-3xl text-center mb-4">{CAFE_HOW_TO_ORDER.title}</h2>
        <ul className="flex flex-col gap-3">
          {CAFE_HOW_TO_ORDER.points.map((point) => (
            <li key={point.title} className="flex gap-3">
              <span className="text-[#2A2622] font-semibold mt-0.5" aria-hidden="true">✓</span>
              <div>
                <h3 className="font-semibold text-base">{point.title}</h3>
                <p className="text-base leading-normal text-neutral-700">{point.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-center text-base text-neutral-800">
          {CAFE_HOW_TO_ORDER.contact}{" "}
          <a href={OPERATOR.phoneHref} className="whitespace-nowrap font-semibold text-[#2A2622] underline underline-offset-4">{OPERATOR.phone}</a>
        </p>
      </section>

      <section className="max-w-2xl mx-auto w-full flex flex-col gap-8">
        {/* Ochutnávka do provozu (20. 11. 2026): objednávka na e-shopu; dosavadní formulář zůstává jako druhá možnost */}
        {tastingSkus.length > 0 ? (
          <>
            <CafeTastingForm available={tastingSkus} beginas={beginas} />
            {/* 22. 11. 2026 (Lucie): tři otázky těsně před telefonním formulářem, odpověď po kliknutí */}
            <section aria-labelledby="kavarny-otazky" className="flex flex-col gap-3">
              <h2 id="kavarny-otazky" className="font-serif text-2xl text-[#2A2622]">{CAFE_FAQ_TITLE}</h2>
              {/* 9. 12. 2026 (Lucie, report konkurence): stejné otázky i jako strukturovaná data FAQPage */}
              <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(CAFE_FAQ)) }} />
              <div className="flex flex-col gap-2">
                {CAFE_FAQ.map((item) => (
                  <details key={item.question} className="group rounded-xl border border-[#EDE5D8] bg-[#FAF6EF] px-4 py-3">
                    <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-base font-semibold text-[#2A2622]">
                      {item.question}
                      <span aria-hidden="true" className="text-xl text-[#2A2622] transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 text-base leading-normal text-neutral-700">{item.answer}</p>
                  </details>
                ))}
              </div>
              <ShopLink href={CAFE_FAQ_ALL.href} className="self-start text-base font-medium text-[#2A2622] underline underline-offset-4">
                {CAFE_FAQ_ALL.label} →
              </ShopLink>
            </section>
            <CafeForm heading={CAFE_TASTING_FORM_HEADING} anchorId="napiste-nam" intro={CAFE_CALLBACK_TEXT} />
          </>
        ) : (
          <CafeForm />
        )}
        <p className="mt-5 text-center text-base text-neutral-700">
          {CAFE_PRICE_NOTE.before}
          <ShopLink href={CAFE_PRICE_NOTE.href} className="font-medium underline underline-offset-4">
            {CAFE_PRICE_NOTE.link}
          </ShopLink>
          {CAFE_PRICE_NOTE.after} {VAT_NOTE}
        </p>
      </section>
      {/* 29. 11. 2026 (Lucie, audit TOP 5): kontakt pořád po ruce na mobilu */}
      <CafeStickyContact formAnchor="ochutnavka" />
    </article>
  );
}
