import { ArrowRight } from "lucide-react";
import ShopLink from "./ShopLink";
import { CAFE_VIDEOS, CAFE_VIDEOS_TITLE } from "@/lib/eshop/cafeVideos";

// 28. 11. 2026 (Lucie): počítač = svislé video vlevo, text a tlačítko vpravo; mobil = nadpis a název
// nad videem, text a tlačítko pod ním. Video celé na výšku (9 : 16, bez ořezu), spouští se klepnutím
// a zvuk si divák zapne sám.
export default function CafeVideos() {
  if (CAFE_VIDEOS.length === 0) return null;
  return (
    <section aria-labelledby="kavarna-videa" className="max-w-3xl mx-auto w-full flex flex-col gap-8">
      <h2 id="kavarna-videa" className="font-serif text-2xl sm:text-3xl text-center">{CAFE_VIDEOS_TITLE}</h2>
      {CAFE_VIDEOS.map((v) => (
        <div key={v.src} className="grid grid-cols-1 md:grid-cols-[minmax(0,20rem)_1fr] gap-4 md:gap-8 items-center">
          <h3 className="md:hidden font-serif text-xl text-center">{v.title}</h3>
          <video
            src={v.src}
            poster={v.poster}
            controls
            playsInline
            preload="none"
            className="w-full max-w-[20rem] mx-auto aspect-[9/16] object-contain rounded-2xl bg-black"
          />
          <div className="flex flex-col items-center md:items-start text-center md:text-left gap-4">
            <h3 className="hidden md:block font-serif text-2xl">{v.title}</h3>
            <p className="text-lg leading-normal text-neutral-700">{v.text}</p>
            <ShopLink href={v.button.href} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-7 py-3.5 text-lg font-semibold text-white w-full sm:w-auto">
              {v.button.label}
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </ShopLink>
          </div>
        </div>
      ))}
    </section>
  );
}
