// Lucie 9. 12. 2026: objednávka zadaná ručně / přes asistenta („Dýňová polévka – 3 l“)
// neměla vazbu na katalog → ve Výrobě „bez nákladu (není recept)“. Když chybí SKU,
// dohledáme balení podle názvu položky (název produktu + objem). Jen jednoznačná shoda.

export type CatalogVariant = { variantId: string; productName: string; sku: string; volumeMl: number | null; label: string | null };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** „3 l“ → 3000, „500 ml“ → 500, „0,5 l“ → 500. */
export function parseVolumeMl(text: string): number | null {
  const m = norm(text).match(/(\d+(?:[.,]\d+)?)\s*(ml|l)\b/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(m[2] === "l" ? n * 1000 : n);
}

/** Rozdělí „Dýňová polévka – 3 l“ na název a objem. */
export function splitItemName(name: string): { product: string; volumeMl: number | null } {
  const parts = name.split(/\s+[–—-]\s+/);
  if (parts.length >= 2) {
    const vol = parseVolumeMl(parts[parts.length - 1]);
    if (vol !== null) return { product: parts.slice(0, -1).join(" – "), volumeMl: vol };
  }
  return { product: name, volumeMl: null };
}

/** Vrátí variantu jen při jednoznačné shodě; jinak null. */
export function matchVariantByName(itemName: string, catalog: CatalogVariant[]): CatalogVariant | null {
  const { product, volumeMl } = splitItemName(itemName);
  const sameProduct = catalog.filter((v) => norm(v.productName) === norm(product));
  if (sameProduct.length === 0) return null;
  if (volumeMl === null) return sameProduct.length === 1 ? sameProduct[0] : null;
  const sameVolume = sameProduct.filter((v) => v.volumeMl === volumeMl);
  return sameVolume.length === 1 ? sameVolume[0] : null;
}
