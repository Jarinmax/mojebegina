import Image from "next/image";
import ShopLink from "@/components/eshop/ShopLink";
import { SOUP_TO_GO_PATH, SOUP_TO_GO_PHOTO } from "@/lib/eshop/soupToGo";

// 2. 12. 2026 (Lucie): „Polévka s sebou“ je hlavní chyták pro kavárny — velký pruh nahoře
// na úvodní stránce a na Pro kavárny. Cena porce se počítá na stránce (soupPortionRows).
export default function SoupToGoBanner({ perPortionKc, className = "" }: { perPortionKc: number; className?: string }) {
  return (
    <ShopLink
      href={SOUP_TO_GO_PATH}
      className={`group block w-full rounded-2xl border border-[#EDE5D8] bg-[#FAF6EF] overflow-hidden hover:border-[#A51C1C] transition-colors ${className}`}
    >
      <span className="grid grid-cols-[7rem_1fr] sm:grid-cols-[13rem_1fr] items-center gap-4 sm:gap-8 p-3 sm:p-5">
        <Image src={SOUP_TO_GO_PHOTO.src} alt={SOUP_TO_GO_PHOTO.alt} width={416} height={416} className="w-full aspect-square rounded-xl object-cover" />
        <span className="flex flex-col items-start gap-1.5 sm:gap-2">
          <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-[#A51C1C]">Novinka pro kavárny, bistra a stánky</span>
          <span className="font-serif text-2xl sm:text-4xl leading-tight text-[#2A2622]">Polévka s sebou</span>
          <span className="text-sm sm:text-lg text-neutral-700">
            Natočit, ohřát, prodat v kelímku. Porce od {Math.round(perPortionKc)} Kč včetně dopravy.
          </span>
          <span className="mt-1 inline-flex items-center justify-center rounded-full bg-[#A51C1C] group-hover:bg-[#8A1616] px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base font-semibold text-white">
            Jak na to →
          </span>
        </span>
      </span>
    </ShopLink>
  );
}
