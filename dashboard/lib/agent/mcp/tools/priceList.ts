// Ceník e-shopu begina.cz pro asistenta — JEN ČTENÍ (Jaroslav Blahout přes
// požadavek 2. 12. 2026: „potřebuji se zeptat na aktuální ceny při přípravě
// hovorů a nabídek“; schválil Jaroslav Viner téhož dne). Stejná data jako
// veřejný e-shop (loadCatalog): aktivní produkty a balení, konečné ceny.
// Žádné nákupní ceny, marže ani receptury — ty jsou jen v recipes_price_list
// (vedení).
import "server-only";
import { db } from "@/lib/db/client";
import { loadCatalog } from "@/lib/eshop/catalogDb";
import { optionalString } from "../args";
import { defineTool, type AgentTool } from "../define";

const PUBLIC_ORIGIN = "https://begina.cz";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export const PRICE_LIST_TOOLS: AgentTool[] = [
  defineTool({
    name: "get_price_list",
    title: "Ceník e-shopu begina.cz",
    description:
      "Aktuální ceny produktů Beginy tak, jak jsou na e-shopu begina.cz: produkt, kategorie, balení, konečná cena v Kč (Begina není plátce DPH, ceny bez dopravy), " +
      "počet porcí a cena za porci, vyprodáno / kusy skladem a odkaz na produkt. Volitelně filtr query (část názvu produktu, balení nebo kategorie, např. „zázvor“, „3 l“, „polévky“). " +
      "Jen veřejné prodejní ceny — žádné nákupní ceny ani slevy; slevu pro zákazníka musí schválit vedení.",
    write: false,
    properties: {
      query: { type: "string", description: "Nepovinné: hledaný text (bez diakritiky stačí), např. „zázvor“, „ochutnávka“, „sirupy“, „3 l“." },
    },
    required: [],
    parse: (args) => ({ query: optionalString(args, "query", 100) }),
    execute: async ({ query }) => {
      const catalog = await loadCatalog(db);
      const categoryName = new Map(catalog.categories.map((c) => [c.slug, c.name]));
      const words = query ? norm(query).split(/\s+/).filter(Boolean) : [];
      const products = catalog.products
        .map((p) => ({
          name: p.name,
          category: categoryName.get(p.category) ?? p.category,
          url: `${PUBLIC_ORIGIN}/produkt/${p.slug}`,
          packages: p.variants.map((v) => {
            const extra = v as typeof v & { servings?: number | null; soldOut?: boolean; stockQty?: number };
            return {
              package: v.label ?? "balení neuvedeno",
              priceKc: v.priceKc,
              servings: extra.servings ?? null,
              pricePerServingKc: extra.servings ? Math.round((v.priceKc / extra.servings) * 100) / 100 : null,
              soldOut: extra.soldOut === true,
              ...(extra.stockQty !== undefined ? { inStock: extra.stockQty } : {}),
            };
          }),
        }))
        .filter((p) => {
          if (words.length === 0) return true;
          const hay = norm(`${p.name} ${p.category} ${p.packages.map((x) => x.package).join(" ")}`);
          return words.every((w) => hay.includes(w));
        });
      return {
        ok: true,
        summary: { products: products.length },
        data: {
          products,
          note: "Konečné ceny z e-shopu begina.cz (Begina není plátce DPH), bez dopravy. Slevu, akci nebo jinou cenu pro zákazníka musí schválit vedení.",
          ...(products.length === 0 && query ? { hint: "Nic neodpovídá — zkus kratší slovo nebo bez filtru." } : {}),
        },
      };
    },
  }),
];
