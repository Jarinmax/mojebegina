// Polévka s sebou v kelímku — nový směr pro kavárny (Lucie 2. 12. 2026).
// Kavárna polévku stočí z beginy, ohřeje a prodá v kelímku. Kelímky neprodáváme (Lucie 2. 12.):
// kavárna je koupí u svého dodavatele obalů; leták do výlohy připravujeme (zatím ho neslibujeme).
export const SOUP_TO_GO_PATH = "/polevka-s-sebou";
// 2. 12. 2026 (Lucie): video z Runway, verze pro web bez zvuku
export const SOUP_TO_GO_VIDEO = { src: "/eshop/video/polevka-s-sebou-v12.mp4", poster: "/eshop/video/polevka-s-sebou-v12-nahled.jpg" } as const;
export const SOUP_TO_GO_TITLE = "Polévka s sebou";
export const SOUP_TO_GO_LEAD = "Polévka v kelímku do ruky – z beginy natočíte, ohřejete a prodáte za minutu";
export const SOUP_TO_GO_DESCRIPTION =
  "Polévka s sebou pro kavárny, bistra a stánky na trzích: porci natočíte z beginy 3 l s kohoutkem, ohřejete a podáte v kelímku. Bez vaření, bez odpadu, porce od 36 Kč včetně chlazené dopravy.";
/** Nejprodávanější polévky (Lucie + Jarin 2. 12. 2026): Dýňová, Kulajda, Tomatová. */
export const SOUP_TO_GO_SLUGS = ["dynova-polevka", "kulajda", "rajcatova-polevka"] as const;
export const SOUP_TO_GO_PHOTO = {
  src: "/eshop/polevky/polevka-s-sebou-kremova-v1.jpg",
  alt: "Begina 3 l Dýňové polévky s kohoutkem a polévka v kraft kelímku s víčkem",
};
export type SoupToGoStep = { title: string; text: string; image?: { src: string; alt: string } };
export const SOUP_TO_GO_STEPS: readonly SoupToGoStep[] = [
  { title: "Natočte", text: "Z beginy natočíte kohoutkem jen jednu porci, 250–300 ml, do konvičky. Zbytek počká v lednici." },
  {
    title: "Ohřejte",
    text: "Ohřejete párou z kávovaru, nejlépe v konvičce, kterou máte jen na polévku. Trysku pak otřete vlhkým hadříkem a krátce odpusťte, stejně jako po mléce. Jde to i v mikrovlnce nebo v hrnci.",
    // 2. 12. 2026 (Lucie): sem patří fotka otření trysky (image: { src: "/eshop/polevky/polevka-s-sebou-otreni-trysky.jpg", alt: "Barista otírá parní trysku kávovaru vlhkým hadříkem" }) – až přijde soubor
  },
  { title: "Prodejte", text: "Nalijete do kelímku, zavřete víčkem a podáte. Celé to zvládnete za minutu." },
];
// 2. 12. 2026 (Lucie): cílíme i na stánkaře na trzích — stánek většinou nemá kávovar s párou
export const SOUP_TO_GO_STAND_TITLE = "Na stánku a na trhu";
export const SOUP_TO_GO_STAND_POINTS = [
  // 12. 12. 2026 (Lucie, audit ChatGPT): bez „celý den z ohřívače“ – teplý pokrm nejméně 60 °C (§ 3 vyhl. 121/2023 Sb.)
  "Kávovar nepotřebujete: polévku ohřejete v polévkovém ohřívači nebo hrnci a naléváte do kelímků.",
  "Beginu s polévkou uchovávejte do 4 °C. Na stánku můžete použít chladicí box, který tuto teplotu udrží. Po otevření spotřebujte třílitrovou beginu do 14 dnů, nejpozději však do data „Spotřebujte do“ na obalu.",
  "Ohřátou polévku podávejte při teplotě nejméně 60 °C a dodržte dobu výdeje stanovenou pro váš provoz.",
  "Bez kuchyně a bez vaření na místě. Hladká polévka se dá pít rovnou z kelímku za chůze.",
] as const;
export const SOUP_TO_GO_CUP_TIP =
  "Kelímky si objednáte u svého dodavatele obalů: papírový kelímek 350 ml s víčkem na horké nápoje. Porce 250–300 ml se do něj vejde s rezervou, aby se při nesení nevylévala. Polévka je hladká, takže se dá pít rovnou z kelímku za chůze.";
export const SOUP_TO_GO_POINTS = [
  "Po otevření vydrží v lednici 14 dní – natáčíte postupně, nic nevyhodíte",
  "100% rostlinné polévky z čisté filtrované vody",
  "Chlazeně po celé ČR, osobní odběr ve Viticích u Kolína",
  // 2. 12. 2026 (Lucie): leták do výlohy zatím není – bod vrátit, až bude hotový
  "K první třílitrové begině 2 vzorky polévek a 2 vzorky sirupů zdarma",
] as const;

/** Za kolik prodávat na stánku (Lucie 12. 12. 2026, podle auditu Muse). Náklad se počítá vždy
 *  z ceníku (portionPrices), takže čísla na webu sedí s košíkem. */
export const SOUP_TO_GO_PRICE_TITLE = "Polévka v kelímku na stánek: za kolik ji prodávat?";
export const SOUP_TO_GO_PRICE_TIERS: readonly { priceKc: readonly number[]; label: string }[] = [
  { priceKc: [69], label: "rychlý prodej a menší trhy" },
  { priceKc: [79, 89], label: "standardní vánoční trh" },
  { priceKc: [99], label: "centrum, velký trh nebo polévka s toppingem" },
];
export const SOUP_TO_GO_PRICE_NOTE = "Porce 250 ml. Částky jsou rozdíl mezi prodejní cenou a nákladem na polévku včetně chlazené dopravy, bez kelímku s víčkem, nájmu stánku a práce.";
