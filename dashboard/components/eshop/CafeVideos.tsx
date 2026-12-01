import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import ShopLink from "./ShopLink";
import { CAFE_VIDEOS, CAFE_VIDEOS_TITLE } from "@/lib/eshop/cafeVideos";

// 28. 11. 2026 22:42 (Lucie): video nahoře a velké, vedle něj texty (nadpis stránky, body, popis videa),
// POD videem tři karty (první begina, ochutnávky) – a všechno na jedné obrazovce bez posouvání.
// Výška videa se proto řídí výškou okna (min(32rem, 100svh − 22rem)), šířka podle poměru 9 : 16.
// Mobil: texty, video, popis, tlačítko a karty pod sebou.
export default function CafeVideos({ intro, children }: { intro?: ReactNode; children?: ReactNode }) {
  const v = CAFE_VIDEOS[0];
  if (!v) return <>{intro}{children}</>;
  return (
    <section aria-labelledby="kavarna-videa" className="w-full flex flex-col gap-4 md:gap-5">
      {/* 29. 11. 2026 01:56 (Lucie): video uprostřed obrazovky, texty rozložené vlevo a vpravo od něj,
          karty pod tím; video o kus menší, aby se vše vešlo bez posouvání.
          Mobil: intro → video → popis → tlačítko → karty. */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-6 lg:gap-x-10 gap-y-4 md:items-center">
        <div>{intro}</div>
        <video
          src={v.src}
          poster={v.poster}
          controls
          playsInline
          preload="none"
          className="cafe-video w-full max-w-[18rem] md:max-w-none md:w-auto mx-auto aspect-[9/16] object-contain rounded-2xl bg-black"
        />
        <style>{`@media (min-width: 768px) { .cafe-video { height: min(28rem, calc(100svh - 23rem)); min-height: 18rem; } }`}</style>
        <div className="flex flex-col gap-2.5 min-w-0">
          <h2 id="kavarna-videa" className="font-serif text-2xl lg:text-[1.6rem] leading-tight text-center md:text-left">{CAFE_VIDEOS_TITLE}</h2>
          <h3 className="font-serif text-lg text-[#2A2622] text-center md:text-left">{v.title}</h3>
          <p className="text-base leading-normal text-neutral-700 text-center md:text-left">{v.text}</p>
          <ShopLink href={v.button.href} className="md:hidden inline-flex items-center justify-center gap-2 rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-7 py-3.5 text-lg font-semibold text-white">
            {v.button.label}
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </ShopLink>
        </div>
      </div>
      {children}
    </section>
  );
}
