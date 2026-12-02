// Polévka s sebou v kelímku — nový směr pro kavárny (Lucie 2. 12. 2026).
// Kavárna polévku stočí z beginy, ohřeje a prodá v kelímku. Kelímky neprodáváme (Lucie 2. 12.):
// kavárna je koupí u svého dodavatele obalů; k první objednávce přibalíme leták do výlohy.
export const SOUP_TO_GO_PATH = "/polevka-s-sebou";
export const SOUP_TO_GO_TITLE = "Polévka s sebou";
export const SOUP_TO_GO_LEAD = "Polévka v kelímku do ruky – z beginy natočíte, ohřejete a prodáte za minutu";
export const SOUP_TO_GO_DESCRIPTION =
  "Polévka s sebou pro kavárny a bistra: porci natočíte z beginy 3 l s kohoutkem, ohřejete a podáte v kelímku. Bez vaření, bez odpadu, porce od 36 Kč včetně chlazené dopravy.";
/** Nejprodávanější polévky (Lucie + Jarin 2. 12. 2026): Dýňová, Kulajda, Tomatová. */
export const SOUP_TO_GO_SLUGS = ["dynova-polevka", "kulajda", "rajcatova-polevka"] as const;
export const SOUP_TO_GO_PHOTO = {
  src: "/eshop/polevky/polevka-s-sebou-kremova-v1.jpg",
  alt: "Begina 3 l Dýňové polévky s kohoutkem a polévka v kraft kelímku s víčkem",
};
export const SOUP_TO_GO_STEPS = [
  { title: "Natočte", text: "Z beginy natočíte kohoutkem jen jednu porci, 250–300 ml. Zbytek počká v lednici." },
  { title: "Ohřejte", text: "Ohřejete párou z kávovaru, v mikrovlnce nebo v hrnci. Polévka je hladká, bez kousků." },
  { title: "Prodejte", text: "Nalijete do kelímku, zavřete víčkem a podáte. Celé to zvládnete za minutu." },
] as const;
export const SOUP_TO_GO_CUP_TIP =
  "Kelímky si objednáte u svého dodavatele obalů: papírový kelímek 350 ml s víčkem na horké nápoje. Porce 250–300 ml se do něj vejde s rezervou, aby se při nesení nevylévala. Polévka je hladká, takže se dá pít rovnou z kelímku za chůze.";
export const SOUP_TO_GO_POINTS = [
  "Po otevření vydrží v lednici 14 dní – natáčíte postupně, nic nevyhodíte",
  "100% rostlinné polévky z čisté filtrované vody",
  "Chlazeně po celé ČR, osobní odběr ve Viticích",
  "K první objednávce přibalíme leták do výlohy „Polévka s sebou“",
] as const;
