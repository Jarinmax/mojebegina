import Image from "next/image";
import ShopLink from "./ShopLink";
import { HOME_SYRUP_BLOCK } from "@/lib/eshop/homeContent";

// 1. 12. 2026 (Lucie): úvod byl postavený jen na polévkách, sirupy se upozadily.
// Blok sirupů hned pod videem, stejně velký jako polévkový: fotka limonáda + hrnek,
// tlačítka Objednat sirupy a Ochutnávkový set. Mobil pod sebou, počítač fotka vpravo.
export default function HomeSyrupBlock({ setSlug, setPriceKc }: { setSlug: string | null; setPriceKc: number }) {
  return (
    <section className="bg-white" aria-labelledby="home-syrup-block">
      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10 flex flex-col md:flex-row-reverse items-center md:justify-center gap-5 md:gap-12">
        <span className="relative block w-full max-w-sm md:max-w-none md:w-[24rem] aspect-[4/5] overflow-hidden rounded-2xl bg-white">
          <Image src={HOME_SYRUP_BLOCK.photo} alt={HOME_SYRUP_BLOCK.photoAlt} fill sizes="(min-width: 768px) 24rem, 90vw" className="object-cover" />
        </span>
        <div className="text-center md:text-left max-w-md">
          <h2 id="home-syrup-block" className="font-serif text-3xl sm:text-4xl text-[#2A2622] leading-tight">{HOME_SYRUP_BLOCK.title}</h2>
          <p className="mt-3 text-base sm:text-lg text-neutral-700">{HOME_SYRUP_BLOCK.text}</p>
          <div className="mt-5 flex flex-wrap gap-3 justify-center md:justify-start">
            <ShopLink href="/kategorie/sirupy" className="rounded-full bg-[#A51C1C] hover:bg-[#8A1616] text-white font-semibold px-6 py-3 text-base">Objednat sirupy</ShopLink>
            {setSlug && (
              <ShopLink href={`/produkt/${setSlug}`} className="rounded-full border-2 border-[#2A2622] text-[#2A2622] font-semibold px-5 py-2.5 text-base">{`Ochutnávkový set za ${setPriceKc} Kč`}</ShopLink>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
