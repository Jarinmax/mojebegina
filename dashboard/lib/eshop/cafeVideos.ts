// 28. 11. 2026 (Lucie): sekce „Jak se Begina podává v kavárně“ na stránce Pro kavárny a bistra.
// Další krátká videa se přidají jen dalším záznamem do CAFE_VIDEOS (soubor do public/eshop/video/).
// Zatím pracovní verze bez hudby – finální video s hudbou dodá Lucie před zveřejněním.

export const CAFE_VIDEOS_TITLE = "Jak se polévka z beginy podává v kavárně"; // Lucie 28. 11. 22:33 (dřív „Jak se Begina podává v kavárně“)

export type CafeVideo = {
  title: string;
  text: string;
  src: string;
  /** Náhled = závěrečný záběr, polévka teče z konvičky do misky. */
  poster: string;
  button: { label: string; href: string };
};

export const CAFE_VIDEOS: CafeVideo[] = [
  {
    title: "Dýňová polévka z lednice na stůl",
    text: "Když si host objedná polévku, natočíte z kohoutku jednu porci do konvičky, ohřejete ji párou z kávovaru a nalijete do misky. Trysku pak otřete a krátce odpusťte, mléko po polévce nechytne žádnou chuť.",
    src: "/eshop/video/reel-z-lednice-v4.mp4",
    poster: "/eshop/video/reel-z-lednice-v4-nahled.jpg",
    button: { label: "Ochutnat 3 polévky", href: "/produkt/ochutnavka-polevek-3x450#vyber" },
  },
];
