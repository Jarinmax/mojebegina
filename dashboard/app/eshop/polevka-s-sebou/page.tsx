import { applyFuelSurchargeFromDb } from "@/lib/eshop/fuelSurchargeServer";
import type { Metadata } from "next";
import Image from "next/image";
import { pageShareMeta } from "@/lib/eshop/shareMeta";
import ShopLink from "@/components/eshop/ShopLink";
import ProductCard from "@/components/eshop/ProductCard";
import PortionPriceTable from "@/components/eshop/PortionPriceTable";
import { getCatalog } from "@/lib/eshop/catalogServer";
import { soupPortionRows } from "@/lib/eshop/portionPrices";
import { CAFE_PATH } from "@/lib/eshop/cafePage";
import {
  SOUP_TO_GO_CUP_TIP,
  SOUP_TO_GO_DESCRIPTION,
  SOUP_TO_GO_LEAD,
  SOUP_TO_GO_PATH,
  SOUP_TO_GO_PHOTO,
  SOUP_TO_GO_POINTS,
  SOUP_TO_GO_SLUGS,
  SOUP_TO_GO_PRICE_NOTE,
  SOUP_TO_GO_PRICE_TIERS,
  SOUP_TO_GO_PRICE_TITLE,
  SOUP_TO_GO_STAND_POINTS,
  SOUP_TO_GO_STAND_TITLE,
  SOUP_TO_GO_STEPS,
  SOUP_TO_GO_TITLE,
  SOUP_TO_GO_VIDEO,
} from "@/lib/eshop/soupToGo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${SOUP_TO_GO_TITLE} – pro kavárny, bistra a stánky`,
  description: SOUP_TO_GO_DESCRIPTION,
  alternates: { canonical: SOUP_TO_GO_PATH },
  ...pageShareMeta(SOUP_TO_GO_TITLE, SOUP_TO_GO_DESCRIPTION, SOUP_TO_GO_PATH),
};

const czk = (v: number) => `${Math.round(v).toLocaleString("cs-CZ")} Kč`;

// Polévka s sebou v kelímku (Lucie 2. 12. 2026). Texty: lib/eshop/soupToGo.ts.
export default async function Page() {
  await applyFuelSurchargeFromDb();
  const catalog = await getCatalog().catch(() => null);
  // 2. 12. 2026 (Lucie): ukázat všechny polévky (každá kavárna si může vybrat jinou), nejprodávanější první
  const allSoups = (catalog?.products ?? []).filter((p) => p.category === "polevky" && !p.slug.startsWith("ochutnavka"));
  const rank = (slug: string) => {
    const i = (SOUP_TO_GO_SLUGS as readonly string[]).indexOf(slug);
    return i === -1 ? SOUP_TO_GO_SLUGS.length : i;
  };
  const soups = [...allSoups].sort((a, b) => rank(a.slug) - rank(b.slug));
  const priceRows = soupPortionRows([1, 3, 5]);
  // Stánek (Lucie 12. 12. 2026): náklad z ceníku – 5 begin, porce 250 ml, celé Kč
  const five = priceRows[2];
  const one = soupPortionRows([1])[0];
  const cost5 = Math.round(five.perPortionKc);
  const kcText = (n: number) => `${n.toLocaleString("cs-CZ")}\u00a0Kč`;
  const weekendPrice = 79;
  const weekendTotal = five.portions * weekendPrice;
  return (
    <>
      <header className="bg-[#FAF6EF] border-b border-[#EDE5D8]">
        <div className="max-w-5xl mx-auto px-4 py-10 sm:py-14 grid gap-8 md:grid-cols-2 md:items-center">
          <div className="text-center md:text-left">
            <p className="text-sm font-semibold uppercase tracking-wide text-[#A51C1C]">Pro kavárny, bistra a stánky</p>
            <h1 className="mt-2 font-serif text-3xl sm:text-5xl leading-tight text-[#2A2622] text-balance">{SOUP_TO_GO_TITLE}</h1>
            <p className="mt-3 text-base sm:text-lg text-neutral-600 text-balance">{SOUP_TO_GO_LEAD}</p>
            <p className="mt-5 text-[#2A2622]">
              <span className="font-serif text-4xl">od {czk(five.perPortionKc)}</span>{" "}
              <span className="text-neutral-600">za porci 250 ml včetně chlazené dopravy</span>
            </p>
            <p className="mt-1 text-sm text-neutral-600">
              Při objednávce {five.order} ({five.portions} porcí). Při {priceRows[1].order} vyjde porce na {czk(priceRows[1].perPortionKc)}, při {priceRows[0].order} na {czk(priceRows[0].perPortionKc)}.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
              <a href="#polevky" className="inline-flex items-center justify-center rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-6 py-3 text-base font-semibold text-white">
                Vybrat polévky
              </a>
              <ShopLink href={CAFE_PATH} className="inline-flex items-center justify-center rounded-full border-2 border-[#A51C1C] px-6 py-3 text-base font-semibold text-[#A51C1C] hover:bg-[#FBF3E6]">
                Vše pro kavárny a bistra
              </ShopLink>
            </div>
          </div>
          {/* 2. 12. 2026 (Lucie): v hlavičce video Polévka s sebou (v11, bez zvuku, ve smyčce) místo fotky */}
          <video
            src={SOUP_TO_GO_VIDEO.src}
            poster={SOUP_TO_GO_VIDEO.poster}
            className="w-auto max-w-full h-[70svh] md:h-[36rem] aspect-[9/16] mx-auto rounded-2xl bg-black object-cover"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={SOUP_TO_GO_PHOTO.alt}
          />
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-10 sm:py-12 flex flex-col gap-10">
        <section>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#2A2622] text-center">Jak to funguje</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {SOUP_TO_GO_STEPS.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-[#EDE5D8] bg-white p-5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#A51C1C] font-semibold text-white">{i + 1}</span>
                <h3 className="mt-3 font-serif text-xl text-[#2A2622]">{step.title}</h3>
                <p className="mt-1 text-neutral-700 leading-relaxed">{step.text}</p>
                {step.image && (
                  <Image src={step.image.src} alt={step.image.alt} width={480} height={320} className="mt-3 w-full max-w-[16rem] rounded-xl object-cover" />
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-[#EDE5D8] bg-white p-5 sm:p-7">
          <h2 className="font-serif text-2xl text-[#2A2622]">{SOUP_TO_GO_STAND_TITLE}</h2>
          <ul className="mt-3 flex flex-col gap-2 text-[#2A2622]">
            {SOUP_TO_GO_STAND_POINTS.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="text-[#A51C1C] font-semibold" aria-hidden="true">✓</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#EDE5D8] bg-white p-5 sm:p-7">
          <h2 className="font-serif text-2xl text-[#2A2622]">{SOUP_TO_GO_PRICE_TITLE}</h2>
          <p className="mt-2 text-[#2A2622]">Natočíte z beginy, ohřejete a prodáte za minutu. Při objednávce 5 begin vás porce 250 ml stojí {kcText(cost5)} včetně chlazené dopravy.</p>
          <ul className="mt-3 flex flex-col gap-2 text-[#2A2622]">
            {SOUP_TO_GO_PRICE_TIERS.map((tier) => (
              <li key={tier.label} className="flex gap-2">
                <span className="text-[#A51C1C] font-semibold" aria-hidden="true">✓</span>
                <span>
                  <strong>{tier.priceKc.map((p) => p.toLocaleString("cs-CZ")).join("–")}&nbsp;Kč</strong> – {tier.label}. Zbude vám zhruba{" "}
                  {tier.priceKc.map((p) => kcText(p - cost5)).join(" až ")} na porci.
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[#2A2622]">
            Příklad na víkend: 5 begin je {five.portions} porcí. Při ceně {kcText(weekendPrice)} je tržba {kcText(weekendTotal)} a náklad na polévku včetně chlazené dopravy {kcText(five.totalKc)}. Rozdíl je {kcText(weekendTotal - five.totalKc)}.
          </p>
          <p className="mt-2 text-[#2A2622]">
            Na stánek se vyplatí vzít 5 begin. Druhy polévek můžete libovolně kombinovat, třeba Dýňovou polévku, Kulajdu a Tomatovou polévku. Při jedné begině vychází porce na {kcText(Math.round(one.perPortionKc))}, proto se cena 69&nbsp;Kč vyplatí až při větší objednávce.
          </p>
          <p className="mt-3 text-sm text-neutral-600">{SOUP_TO_GO_PRICE_NOTE}</p>
        </section>

        <section>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#2A2622] text-center">Kolik vás stojí porce</h2>
          <p className="mt-2 mb-5 text-center text-neutral-600">Cena porce 250 ml včetně chlazené dopravy podle počtu begin v objednávce</p>
          <PortionPriceTable rows={priceRows} />
          <p className="mt-3 text-sm text-neutral-600 text-center">Begina 3 l = 12 porcí. Beginy můžete v objednávce libovolně kombinovat.</p>
        </section>

        <section className="rounded-2xl border border-[#EDE5D8] bg-[#FAF6EF] p-5 sm:p-7">
          <h2 className="font-serif text-2xl text-[#2A2622]">Proč polévka z beginy</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-[#2A2622]">
            {SOUP_TO_GO_POINTS.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="text-[#A51C1C] font-semibold" aria-hidden="true">✓</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-neutral-600">
            <strong className="font-semibold text-[#2A2622]">Jaké kelímky:</strong> {SOUP_TO_GO_CUP_TIP}
          </p>
        </section>

        <section id="polevky" className="scroll-mt-28">
          <h2 className="font-serif text-2xl sm:text-3xl text-[#2A2622] text-center">Vyberte si polévky</h2>
          <p className="mt-2 text-center text-neutral-600">Všechny jsou hladké, bez kousků – projdou kohoutkem i kelímkem. Nejprodávanější jsou první.</p>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {soups.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
