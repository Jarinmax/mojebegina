// ESHOP 1.0 — tvar katalogu, se kterým pracuje e-shop za běhu. Plní ho
// VÝHRADNĚ databáze (catalogDb.ts → loadCatalog). lib/eshop/catalog.ts má
// vlastní typy a slouží jen jako zdroj prvního naplnění DB (migrace 0014).
//
// Modul nesmí importovat nic z MojeBegina (lib/data, lib/auth) — e-shop
// musí jít později oddělit do samostatné aplikace beze změn.

export type DetailSection = { title: string; paragraphs: string[]; bullets: string[] };

export type Category = {
  slug: string;
  name: string;
  image: string | null;
  intro: string[];
  /** Společné sekce na detailu každého produktu kategorie. */
  detailSections: DetailSection[];
  /** Odvozeno: kategorie obsahuje aspoň jeden 18+ produkt. */
  ageRestricted: boolean;
};

export type Variant = {
  sku: string;
  /** null = balení zatím neznámé */
  label: string | null;
  detail: string | null;
  description: string | null;
  priceKc: number;
  volumeMl: number | null;
  servings: number | null;
  /** Hmotnost balení v gramech (doprava podle hmotnosti); null = neznámá nebo nenačtená. */
  weightGrams: number | null;
  /** Vyprodáno: balení je vidět s červeným „Vyprodáno“, ale nejde koupit (sold_out, migrace 0060). */
  soldOut?: boolean;
  /** Kolik kusů zbývá u hlídaného balení (product_variants.stock_qty); undefined = počet se nehlídá. */
  stockQty?: number;
  /** Jen pro Lucii (sirupy 650 ml, Lucie 7. 12. 2026): vidí jen prohlížeč s tajným odkazem. */
  internalOnly?: boolean;
};

export type FoodInfo = {
  ingredients: string | null;
  /** Česky pojmenované alergeny; null = zatím neznámé, [] = bez alergenů. */
  allergens: string[] | null;
  nutritionPer100g: string | null;
  /** tabulka výživových údajů (jen vybrané produkty, nutrition.ts) */
  nutritionTable?: import("./nutrition").NutritionTable | null;
  storage: string | null;
  shelfLife: string | null;
  /** příprava (polévky, sirupy) — categoryFoodInfo.ts */
  preparation?: string | null;
  /** řádek „Vrácení a reklamace“; linkText je odkaz na obchodní podmínky */
  returns?: { before: string; linkText: string; after: string } | null;
};

export type ProductPhoto = { url: string; alt: string | null };

export type Product = {
  /** Jen ochutnávkový set za úvodní cenu: kolik kusů ze 100 zbývá (catalogServer). */
  tastingCampaign?: { remaining: number; regularPriceKc: number };
  /** Průměr a počet hodnocení zákazníků (doplňuje catalogServer); bez hodnocení chybí. */
  rating?: { average: number; count: number };
  slug: string;
  name: string;
  /** slug kategorie */
  category: string;
  shortDescription: string | null;
  highlights: string[];
  description: string[];
  taste: string | null;
  warnings: string[];
  /** hlavní fotografie (katalog, sdílení) = první z galerie */
  image: string | null;
  /** všechny fotografie v pořadí sort_order; chybí = jen \`image\` */
  gallery?: ProductPhoto[];
  variants: Variant[];
  alcoholPercent: number | null;
  isAgeRestricted: boolean;
  foodInfo: FoodInfo;
};

export type Catalog = { categories: Category[]; products: Product[]; /** palivový příplatek CoolBalík v % (z MojeBegina) */ fuelSurchargePercent?: number };
