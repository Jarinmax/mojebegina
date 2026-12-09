import { describe, expect, it } from "vitest";
import { matchVariantByName, parseVolumeMl, splitItemName, type CatalogVariant } from "../variantNameMatch";

const cat: CatalogVariant[] = [
  { variantId: "a", productName: "Dýňová polévka", sku: "dynova-polevka", volumeMl: 3000, label: "3 l" },
  { variantId: "b", productName: "Lipový sirup", sku: "lipovy-650", volumeMl: 650, label: "650 ml" },
  { variantId: "c", productName: "Lipový sirup", sku: "lipovy-500", volumeMl: 500, label: "500 ml" },
];

describe("variantNameMatch", () => {
  it("parses volumes", () => {
    expect(parseVolumeMl("3 l")).toBe(3000);
    expect(parseVolumeMl("0,5 l")).toBe(500);
    expect(parseVolumeMl("650 ml")).toBe(650);
    expect(parseVolumeMl("bez objemu")).toBeNull();
  });
  it("splits name", () => {
    expect(splitItemName("Dýňová polévka – 3 l")).toEqual({ product: "Dýňová polévka", volumeMl: 3000 });
  });
  it("matches the order line from 9. 12.", () => {
    expect(matchVariantByName("Dýňová polévka – 3 l", cat)?.variantId).toBe("a");
    expect(matchVariantByName("dynova polevka - 3 l", cat)?.variantId).toBe("a");
  });
  it("needs volume when product has more variants", () => {
    expect(matchVariantByName("Lipový sirup", cat)).toBeNull();
    expect(matchVariantByName("Lipový sirup – 500 ml", cat)?.variantId).toBe("c");
  });
  it("no guess on unknown", () => {
    expect(matchVariantByName("Kulajda – 3 l", cat)).toBeNull();
  });
});
