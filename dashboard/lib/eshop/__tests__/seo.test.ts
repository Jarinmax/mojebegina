import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, categoryDescription, jsonLd, organizationJsonLd, plainText, productDescription, productJsonLd, productTitle, PRODUCT_SEO_OVERRIDES, truncate } from "../seo";
import type { Category, Product } from "../types";

const category = { slug: "sirupy", name: "Bylinkové sirupy", image: null, intro: ["Bylinkové sirupy připravujeme **řemeslně** z výluhů."], detailSections: [] } as unknown as Category;
const product = {
  slug: "lipovy-sirup",
  name: "Lipový sirup",
  category: "sirupy",
  shortDescription: "3 l: až 150 nápojů (cca 3,70 Kč za nápoj). 650 ml: až 32 nápojů. Při ředění 1 : 10.",
  highlights: [],
  description: ["Lipový sirup je **jemný** sirup s květinovou vůní lipového květu.", "## Pro koho je vhodný", "- pro děti i dospělé"],
  taste: null,
  warnings: [],
  image: "/eshop/sirupy/lipovy-sirup.jpg",
  gallery: [{ url: "/eshop/sirupy/lipovy-sirup.jpg", alt: "Lipový sirup" }, { url: "https://cdn.example/x.jpg", alt: null }],
  variants: [
    { sku: "lipovy-sirup-750ml", label: "650 ml", priceKc: 199 },
    { sku: "lipovy-sirup-3l", label: "3 l", priceKc: 549 },
  ],
  alcoholPercent: null,
  isAgeRestricted: false,
  foodInfo: { allergens: [] },
} as unknown as Product;

describe("seo", () => {
  it("prostý text a zkrácení na celé slovo", () => {
    expect(plainText("## Nadpis\n- **tučně** a [odkaz](https://x)")).toBe("Nadpis tučně a odkaz");
    const t = truncate("slovo ".repeat(60));
    expect(t.length).toBeLessThanOrEqual(158);
    expect(t.endsWith("…")).toBe(true);
    expect(t).not.toMatch(/\s…$/);
  });

  it("popis kategorie obsahuje názvy produktů a úvod; popis a název produktu", () => {
    const d = categoryDescription(category, [product]);
    expect(d).toBe("Bylinkové sirupy Begina: Lipový sirup. Bylinkové sirupy připravujeme řemeslně z výluhů.");
    expect(productDescription(product)).toBe("Lipový sirup je jemný sirup s květinovou vůní lipového květu.");
    expect(productTitle(product, category)).toBe("Lipový sirup – Bylinkové sirupy");
    expect(productTitle(product, null)).toBe("Lipový sirup");
  });

  it("Product JSON-LD: nabídka za každé balení v CZK, absolutní fotky, bez vymyšlených hodnocení", () => {
    const ld = productJsonLd(product, category);
    expect(ld.offers.map((o) => [o.sku, o.price, o.priceCurrency, o.availability])).toEqual([
      ["lipovy-sirup-750ml", "199.00", "CZK", "https://schema.org/InStock"],
      ["lipovy-sirup-3l", "549.00", "CZK", "https://schema.org/InStock"],
    ]);
    expect(ld.image).toEqual(["https://begina.cz/eshop/sirupy/lipovy-sirup.jpg", "https://cdn.example/x.jpg"]);
    expect(ld.url).toBe("https://begina.cz/produkt/lipovy-sirup");
    expect(JSON.stringify(ld)).not.toMatch(/aggregateRating|review/);
    const blocked = productJsonLd({ ...product, foodInfo: { ...product.foodInfo, allergens: null } } as unknown as Product, category);
    expect(blocked.offers[0].availability).toBe("https://schema.org/OutOfStock");
  });

  it("nabídka má dopravu a vrácení: sirup lze vrátit do 14 dnů, chlazený výrobek ne", () => {
    const syrup = productJsonLd(
      { ...product, variants: [{ sku: "a", label: "650 ml", priceKc: 199, weightGrams: 805 }], foodInfo: { allergens: [], storage: "Před otevřením skladujte v suchu a temnu při teplotě do 20 °C. Po otevření uchovávejte v chladničce při teplotě do 4 °C." } } as unknown as Product,
      category
    ).offers[0] as Record<string, any>;
    expect(syrup.shippingDetails.shippingRate).toEqual({ "@type": "MonetaryAmount", value: "267.00", currency: "CZK" });
    expect(syrup.shippingDetails.shippingDestination.addressCountry).toBe("CZ");
    expect(syrup.shippingDetails.deliveryTime.handlingTime.maxValue).toBe(5);
    expect(syrup.hasMerchantReturnPolicy).toMatchObject({
      applicableCountry: "CZ",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
      merchantReturnLink: "https://begina.cz/obchodni-podminky",
    });
    const soup = productJsonLd(
      { ...product, foodInfo: { allergens: [], storage: "Skladujte v chladničce při teplotě do 4 °C, a to před otevřením i po otevření." } } as unknown as Product,
      category
    ).offers[0] as Record<string, any>;
    expect(soup.hasMerchantReturnPolicy.returnPolicyCategory).toBe("https://schema.org/MerchantReturnNotPermitted");
    expect(soup.hasMerchantReturnPolicy.merchantReturnDays).toBeUndefined();
  });

  it("drobečková navigace, organizace a bezpečné vložení do <script>", () => {
    expect(breadcrumbJsonLd([{ name: "Begina", path: "/" }, { name: "Bylinkové sirupy", path: "/kategorie/sirupy" }]).itemListElement[1]).toEqual({
      "@type": "ListItem",
      position: 2,
      name: "Bylinkové sirupy",
      item: "https://begina.cz/kategorie/sirupy",
    });
    expect(organizationJsonLd()[0]).toMatchObject({ "@type": "Organization", name: "Begina", url: "https://begina.cz/" });
    expect(jsonLd({ a: "</script><script>" })).not.toContain("</script>");
  });
});

describe("schválené SEO titulky (Lucie 10. 12. 2026)", () => {
  it("Lipový čaj a Kosmopolitan mají ruční titulek i nezkrácený popis", () => {
    const lipovy = { slug: "lipovy-caj", name: "Lipový čaj", description: ["Jiný text."], shortDescription: "" } as unknown as Parameters<typeof productTitle>[0];
    expect(productTitle(lipovy, null)).toBe("Lipový čaj hotový – 3 l s kohoutkem, horký i s ledem");
    expect(productDescription(lipovy)).toBe(PRODUCT_SEO_OVERRIDES["lipovy-caj"].description);
    expect(productDescription(lipovy)!.endsWith("podávejte s ledem.")).toBe(true);
  });
});
