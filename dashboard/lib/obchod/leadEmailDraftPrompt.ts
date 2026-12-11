// Jarin 7. 12. 2026: „Připravit e-mail“ musí dát hned hotový návrh na kartě,
// který obchodník upraví a pošle sám. Dřív se jen uložila žádost a e-mail
// nikdy nevznikl. Čistá logika promptu (bez sítě) — testovaná vitestem.
import { COLD_SHIPPING_RULES } from "@/lib/eshop/shippingRates";
import { signature } from "./emailTemplates";

export type DraftContext = {
  contactName: string | null;
  companyName: string | null;
  venue: string | null;
  city: string | null;
  seats: number | null;
  recentNotes: string[];
  dictation: string;
  salesName: string | null;
  salesPhone: string | null;
  /** Hotové oslovení, např. „Dobrý den, pane Nováku,“ (Lucie 11. 12. 2026). */
  greeting?: string | null;
};

/** Doprava nejlevnějšího pásma (do 14,99 kg = až 5 begin polévky po 3 l). */
export function shippingFacts(): string {
  const price = COLD_SHIPPING_RULES[0].priceKc;
  const perPortion = (n: number) => (price / ((n * 3000) / 250)).toFixed(2).replace(".", ",");
  return [
    `Chlazená doprava CoolBalík (do 4 °C, hlídaný teplotní řetězec) stojí ${price} Kč za zásilku do 14,99 kg – to je 1 až 5 begin polévky po 3 l (3 l polévky = 2,95 kg).`,
    `Při porci 250 ml je 3 l = 12 porcí. Doprava na porci: 1 begina ${perPortion(1)} Kč, 2 beginy ${perPortion(2)} Kč, 3 beginy ${perPortion(3)} Kč, 5 begin ${perPortion(5)} Kč.`,
  ].join("\n");
}

export function buildDraftPrompt(c: DraftContext): string {
  const who = [c.contactName, c.companyName, c.venue, c.city, c.seats ? `${c.seats} míst` : null].filter(Boolean).join(" · ");
  return `Jsi obchodník firmy Begina (vlastní výroba chlazených hotových krémových polévek a sirupů v 3l balení s kohoutkem „begina“ pro kavárny a bistra; bez konzervantů, polévky jsou úplně rozmixované, bez kousků). Napiš česky profesionální, krátký a vlídný e-mail zákazníkovi po telefonátu podle zápisu obchodníka.

PRAVIDLA
- Vykej. ${c.greeting ? `Začni přesně tímto oslovením na prvním řádku: ${c.greeting}` : "Oslovení „Dobrý den, pane/paní <příjmení v 5. pádě>,“ (doplň háčky a čárky správně). Nikdy jen holé „Dobrý den,“."}
- Shrň, na čem jste se domluvili, a co bude dál. Nic nevymýšlej – žádné termíny, ceny, slevy ani sliby, které v zápisu nejsou.
- Když je řeč o dopravě, buď konkrétní a použij JEN tato čísla:
${shippingFacts()}
- Ceny produktů neuváděj, místo toho odkaz: https://begina.cz/pro-kavarny
- Přehledně: krátké odstavce, sekce s krátkým nadpisem na samostatném řádku, odrážky začínající „- “. Žádný markdown kromě odrážek.
- Na konec vlídnou větu a pak přesně tento podpis:
S přátelským pozdravem
${signature(c.salesName, c.salesPhone)}
- Předmět krátký, např. „Begina – děkuji za dnešní hovor“.

ZÁKAZNÍK: ${who || "neznámý"}
${c.recentNotes.length ? `POSLEDNÍ ZÁPISY Z KARTY:\n${c.recentNotes.map((n) => `- ${n}`).join("\n")}\n` : ""}
ZÁPIS OBCHODNÍKA (diktovaný, může mít chyby):
${c.dictation}`;
}
