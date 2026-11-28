import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import ShopLink from "./ShopLink";
import { CAFE_VIDEOS, CAFE_VIDEOS_TITLE } from "@/lib/eshop/cafeVideos";

// 28. 11. 2026 22:33 (Lucie): na počítači všechno na první obrazovce – svislé video vlevo,
// vpravo nadpis, název ukázky, text a pod tím karty (první begina, ochutnávky) = children.
// Mobil: nadpis a název nad videem, pod ním text, tlačítko a karty.
// Video celé na výšku (9 : 16, bez ořezu), spouští se klepnutím, zvuk si divák zapne sám.
export default function CafeVideos({ children }: { children?: ReactNode }) {
  const v = CAFE_VIDEOS[0];
  if (!v) return <>{children}</>;
  return (
    <section aria-labelledby="kavarna-videa" className="w-full grid grid-cols-1 md:grid-cols-[14rem_1fr] lg:grid-cols-[15rem_1fr] gap-4 md:gap-6 md:items-start">
      <div className="md:hidden text-center">
        <h2 id="kavarna-videa" className="font-serif text-2xl">{CAFE_VIDEOS_TITLE}</h2>
        <h3 className="mt-1 text-base text-neutral-600">{v.title}</h3>
      </div>
      <video
        src={v.src}
        poster={v.poster}
        controls
        playsInline
        preload="none"
        className="w-full max-w-[18rem] md:max-w-none mx-auto aspect-[9/16] object-contain rounded-2xl bg-black"
      />
      <div className="flex flex-col gap-3">
        <h2 className="hidden md:block font-serif text-2xl lg:text-[1.75rem] leading-tight" aria-hidden="true">{CAFE_VIDEOS_TITLE}</h2>
        <h3 className="hidden md:block font-serif text-lg text-[#4A5527]">{v.title}</h3>
        <p className="text-base leading-normal text-neutral-700 text-center md:text-left">{v.text}</p>
        <ShopLink href={v.button.href} className="md:hidden inline-flex items-center justify-center gap-2 rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-7 py-3.5 text-lg font-semibold text-white">
          {v.button.label}
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </ShopLink>
        {children && <div className="mt-2">{children}</div>}
      </div>
    </section>
  );
}
