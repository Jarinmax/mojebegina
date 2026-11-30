import { showRemainingCounter as showCounter } from "../tastingSet";
import { describe, expect, it } from "vitest";
import { createCatalogIndex } from "../catalogIndex";
import { resolveCartLines } from "../cart";
import { priceCart } from "../pricing";
import {
  SET_CAMPAIGN_SKU,
  SET_DEFAULT_CHOICE,
  SET_SKU,
  SET_SLUG,
  baseSku,
  campaignRemaining,
  campaignRunning,
  choiceFromSku,
  choiceLabel,
  isCampaignSetSku,
  setCartSku,
  withChoice,
} from "../tastingSet";
import type { Catalog, Product } from "../types";
import { quoteZasilkovna } from "../zasilkovna";

const food = { ingredients: "x", allergens: [], nutritionPer100g: null, storage: null, shelfLife: null };
const base = { highlights: [], description: [], taste: null, warnings: [], image: null, gallery: [], alcoholPercent: null, isAgeRestricted: false, foodInfo: food };
const variant = (sku: string, priceKc: number, volumeMl: number, weightGrams: number) => ({ sku, label: null, detail: null, description: null, priceKc, volumeMl, servings: null, weightGrams });
const set = (sku: string, priceKc: number, remaining?: number): Product =>
  ({ ...base, slug: SET_SLUG, name: "Ochutnávkový set sirupů 5 × 100 ml", category: "sirupy", shortDescription: null, variants: [variant(sku, priceKc, 500, 900)], ...(remaining === undefined ? {} : { tastingCampaign: { remaining, regularPriceKc: 249 } }) }) as unknown as Product;
const pouch = { ...base, slug: "lipovy-sirup", name: "Lipový sirup", category: "sirupy", shortDescription: null, variants: [{ ...variant("lipovy-sirup-750ml", 199, 650, 805), label: "650 ml" }] } as unknown as Product;
const soup = { ...base, slug: "kulajda", name: "Kulajda", category: "polevky", shortDescription: null, variants: [{ ...variant("kulajda-3l", 379, 3000, 3000), label: "3 l" }] } as unknown as Product;
const categories = [{ slug: "sirupy", name: "Sirupy", image: null, intro: [], detailSections: [], ageRestricted: false }, { slug: "polevky", name: "Polévky", image: null, intro: [], detailSections: [], ageRestricted: false }];
const index = (products: Product[]) => createCatalogIndex({ categories, products } as Catalog);
const CHOICE = setCartSku(SET_CAMPAIGN_SKU, SET_DEFAULT_CHOICE)!;
const opts = { shippingMode: "weight" as const, zasilkovna: true };

describe("ochutnávkový set sirupů", () => {
  it("výběr pěti sirupů se nese v SKU řádku košíku", () => {
    expect(CHOICE).toBe("set-sirupy-5x100-k~sa.li.za.ib.si");
    expect(baseSku(CHOICE)).toBe(SET_CAMPAIGN_SKU);
    expect(choiceFromSku(CHOICE)).toEqual(["sa", "li", "za", "ib", "si"]);
    expect(setCartSku(SET_SKU, ["sa", "li"])).toBeNull();
    expect(choiceFromSku("set-sirupy-5x100~sa.li.za.ib.xx")).toBeNull();
    expect(choiceFromSku(SET_SKU)).toBeNull();
    expect(setCartSku(SET_SKU, ["li", "li", "sa", "me", "he"])).toBeNull(); // stejný sirup dvakrát nejde
    expect(choiceFromSku("set-sirupy-5x100~sa.sa.za.ib.si")).toBeNull();
    expect(setCartSku(SET_SKU, ["me", "sa", "he", "li", "si"])).toBe("set-sirupy-5x100~sa.li.si.he.me"); // pořadí podle nabídky
    expect(choiceLabel(["sa", "li", "si", "he", "me"])).toBe("Šaman, Lipový, Šípkový, Heřmánkový, Meduňkový s levandulí");
    expect(withChoice("Set", CHOICE)).toBe("Set (Šaman, Lipový, Zázvorový, Ibiškový, Šípkový)");
    expect(isCampaignSetSku(CHOICE)).toBe(true);
    expect(isCampaignSetSku("set-sirupy-5x100~sa.li.za.ib.si")).toBe(false);
    expect(campaignRemaining(0)).toBe(100);
    expect(campaignRemaining(97)).toBe(3);
    expect(campaignRemaining(140)).toBe(0);
  });

  it("akční cena platí až od nastaveného termínu (první týden jen běžná cena)", () => {
    expect(campaignRunning(new Date("2026-12-01T10:00:00+01:00"), null)).toBe(false);
    expect(campaignRunning(new Date("2026-11-30T23:59:00+01:00"), "2026-12-01T00:00:00+01:00")).toBe(false);
    expect(campaignRunning(new Date("2026-12-01T00:00:00+01:00"), "2026-12-01T00:00:00+01:00")).toBe(true);
  });

  it("katalog najde balení setu i s výběrem; neplatný výběr je neznámé balení", () => {
    const idx = index([set(SET_CAMPAIGN_SKU, 189, 100)]);
    expect(idx.getVariant(CHOICE)?.variant.sku).toBe(SET_CAMPAIGN_SKU);
    expect(idx.getVariant("set-sirupy-5x100-k~sa.li")).toBeUndefined();
    expect(idx.getVariant("lipovy-sirup-750ml~sa.li.za.ib.si")).toBeUndefined();
    const lines = resolveCartLines([{ sku: CHOICE, quantity: 2 }], idx);
    expect(lines[0].name).toBe("Ochutnávkový set sirupů 5 × 100 ml (Šaman, Lipový, Zázvorový, Ibiškový, Šípkový)");
    expect(lines[0].lineTotalKc).toBe(378);
  });

  it("úvodní cena: samotný set Zásilkovnou zdarma, do objednávky jde SKU bez výběru a výběr v názvu", () => {
    const priced = priceCart([{ sku: CHOICE, quantity: 1 }], "zasilkovna", index([set(SET_CAMPAIGN_SKU, 189, 100)]), opts);
    expect(priced.ok).toBe(true);
    if (!priced.ok) return;
    expect(priced.value.shippingKc).toBe(0);
    expect(priced.value.totalKc).toBe(189);
    expect(priced.value.lines[0]).toMatchObject({ sku: SET_CAMPAIGN_SKU, unitPriceKc: 189, name: "Ochutnávkový set sirupů 5 × 100 ml (Šaman, Lipový, Zázvorový, Ibiškový, Šípkový)" });
  });

  it("pět vybraných příchutí = jeden set 5 × 100 ml za 349 Kč před dopravou (22. 11. 2026)", () => {
    const sku = setCartSku(SET_SKU, ["sa", "li", "za", "ib", "si"])!;
    const priced = priceCart([{ sku, quantity: 1 }], "zasilkovna", index([set(SET_SKU, 349)]), opts);
    expect(priced.ok).toBe(true);
    if (!priced.ok) return;
    expect(priced.value.lines).toHaveLength(1);
    expect(priced.value.lines[0].quantity).toBe(1);
    expect(priced.value.lines[0].lineTotalKc).toBe(349);
    expect(priced.value.totalKc - priced.value.shippingKc).toBe(349);
  });

  it("dva sety s různým výběrem jsou dva řádky; bez výběru set objednat nejde", () => {
    const idx = index([set(SET_CAMPAIGN_SKU, 189, 100)]);
    const other = setCartSku(SET_CAMPAIGN_SKU, ["he", "me", "sa", "li", "za"])!;
    const two = priceCart([{ sku: CHOICE, quantity: 1 }, { sku: other, quantity: 1 }], "zasilkovna", idx, opts);
    expect(two.ok && two.value.lines.map((line) => line.name)).toEqual([
      "Ochutnávkový set sirupů 5 × 100 ml (Šaman, Lipový, Zázvorový, Ibiškový, Šípkový)",
      "Ochutnávkový set sirupů 5 × 100 ml (Šaman, Lipový, Zázvorový, Heřmánkový, Meduňkový s levandulí)",
    ]);
    const bare = priceCart([{ sku: SET_CAMPAIGN_SKU, quantity: 1 }], "zasilkovna", idx, opts);
    expect(bare.ok).toBe(false);
    if (!bare.ok) expect(bare.error).toContain("vyberte prosím pět různých sirupů");
  });

  it("set + sáčky 650 ml = cena Zásilkovny za sáčky (104 Kč); samotný set za běžnou cenu = jen Zásilkovna 89 Kč (krabice v ceně setu)", () => {
    const withPouch = priceCart([{ sku: CHOICE, quantity: 1 }, { sku: "lipovy-sirup-750ml", quantity: 4 }], "zasilkovna", index([set(SET_CAMPAIGN_SKU, 189, 100), pouch]), opts);
    expect(withPouch.ok && withPouch.value.shippingKc).toBe(104);
    const regular = setCartSku(SET_SKU, SET_DEFAULT_CHOICE)!;
    const full = priceCart([{ sku: regular, quantity: 1 }], "zasilkovna", index([set(SET_SKU, 189)]), opts);
    expect(full.ok && full.value.shippingKc).toBe(89);
    expect(full.ok && full.value.totalKc).toBe(278);
    // pět sáčků se do krabice nevejde ani se setem
    expect(quoteZasilkovna([{ quantity: 5, product: pouch, variant: pouch.variants[0] }, { quantity: 1, product: set(SET_CAMPAIGN_SKU, 189), variant: set(SET_CAMPAIGN_SKU, 189).variants[0] }])).toEqual({ available: false, reason: "too_many" });
  });

  it("s chlazeným zbožím se set přibalí a dopravu nezdraží; samotný set chlazenou přepravou nejde", () => {
    const idx = index([set(SET_CAMPAIGN_SKU, 189, 100), soup]);
    const alone = priceCart([{ sku: "kulajda-3l", quantity: 1 }], "rozvoz", idx, opts);
    const withSet = priceCart([{ sku: "kulajda-3l", quantity: 1 }, { sku: CHOICE, quantity: 1 }], "rozvoz", idx, opts);
    expect(alone.ok && withSet.ok && withSet.value.shippingKc === alone.value.shippingKc).toBe(true);
    expect(withSet.ok && withSet.value.subtotalKc).toBe(379 + 189);
    const onlySet = priceCart([{ sku: CHOICE, quantity: 1 }], "rozvoz", idx, opts);
    expect(onlySet.ok).toBe(false);
    const sk = priceCart([{ sku: CHOICE, quantity: 1 }], "rozvoz", idx, { ...opts, destination: "sk" });
    expect(sk.ok).toBe(false);
    const pickup = priceCart([{ sku: CHOICE, quantity: 1 }], "osobni-odber", idx, opts);
    expect(pickup.ok && pickup.value.totalKc).toBe(189);
  });

  it("za úvodní cenu nejde objednat víc setů, než kolik zbývá ze 100", () => {
    const over = priceCart([{ sku: CHOICE, quantity: 3 }], "zasilkovna", index([set(SET_CAMPAIGN_SKU, 189, 2)]), opts);
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toContain("zbývá jen 2 ks");
    expect(priceCart([{ sku: CHOICE, quantity: 2 }], "zasilkovna", index([set(SET_CAMPAIGN_SKU, 189, 2)]), opts).ok).toBe(true);
  });
});

describe("choiceLine – příchutě pod názvem setu (Lucie 23. 11. 2026)", () => {
  it("vypíše výběr větou", async () => {
    const { choiceLine } = await import("../tastingSet");
    expect(choiceLine("set-sirupy-5x100~sa.li.za.ib.si")).toBe("Vaše příchutě: Šaman, lipový, zázvorový, ibiškový a šípkový.");
  });
  it("dva různé sety mají různý řádek", async () => {
    const { choiceLine } = await import("../tastingSet");
    expect(choiceLine("set-sirupy-5x100~sa.za.ib.si.he")).toBe("Vaše příchutě: Šaman, zázvorový, ibiškový, šípkový a heřmánkový.");
  });
  it("u jiného zboží nic", async () => {
    const { choiceLine } = await import("../tastingSet");
    expect(choiceLine("lipovy-sirup-3l")).toBeNull();
  });
});

describe("počítadlo setů", () => {
  it("ukáže se až od 80 zbývajících", () => {
    expect(showCounter(100)).toBe(false);
    expect(showCounter(81)).toBe(false);
    expect(showCounter(80)).toBe(true);
  });
});
