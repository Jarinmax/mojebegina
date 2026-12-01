import ShopLink from "./ShopLink";
import { HOME_REEL } from "@/lib/eshop/homeContent";

// 1. 12. 2026 (Lucie + Jarin): video „Z lednice na stůl“ úplně nahoře na úvodu.
// Spouští se samo, bez zvuku, ve smyčce (autoplay funguje v prohlížečích jen ztlumené).
// Mobil: video přes šířku (na výšku 9 : 16, nejvýš 70 % výšky okna), pod ním nadpis a tlačítka.
// Počítač: video vlevo, text a tlačítka vpravo.
export default function HomeReelHero() {
  if (!HOME_REEL.src) return null;
  return (
    <section className="bg-[#FAF6EF]" aria-labelledby="home-reel-hero">
      <div className="max-w-5xl mx-auto px-4 pt-4 pb-6 sm:pt-6 flex flex-col md:flex-row items-center md:justify-center gap-5 md:gap-12">
        <video
          src={HOME_REEL.src}
          poster={HOME_REEL.poster ?? undefined}
          className="w-auto max-w-full h-[70svh] md:h-[38rem] aspect-[9/16] rounded-2xl bg-black object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={HOME_REEL.title}
        />
        <div className="text-center md:text-left max-w-md">
          <h2 id="home-reel-hero" className="font-serif text-3xl sm:text-4xl text-[#2A2622] leading-tight">{HOME_REEL.title}</h2>
          <p className="mt-3 text-base sm:text-lg text-neutral-700">{HOME_REEL.caption}</p>
          <div className="mt-5 flex flex-wrap gap-3 justify-center md:justify-start">
            <ShopLink href="/kategorie/polevky" className="rounded-full bg-[#A51C1C] hover:bg-[#8A1616] text-white font-semibold px-6 py-3 text-base">Objednat polévky</ShopLink>
            <ShopLink href="/kategorie/sirupy" className="rounded-full border-2 border-[#2A2622] text-[#2A2622] font-semibold px-5 py-2.5 text-base">Objednat sirupy</ShopLink>{/* 1. 12. 2026 (Lucie): dřív „Chci ochutnat“ → /pro-kavarny#ochutnavka */}
          </div>
        </div>
      </div>
    </section>
  );
}
