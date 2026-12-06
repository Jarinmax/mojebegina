import { describe, expect, it } from "vitest";
import { leafletFolders } from "../letakyCatalog";
import { LETAKY_MANIFEST } from "../manifest";

describe("leafletFolders", () => {
  it("Kavárny mají karty s plakátem A4 i A3 (Lucie 6. 12. 2026)", () => {
    const k = leafletFolders(LETAKY_MANIFEST).find((f) => f.key === "kavarny")!;
    expect(k.label).toBe("Kavárny");
    expect(k.items).toHaveLength(13);
    expect(k.items[0].name).toBe("Dýňová polévka");
    expect(k.items[0].group).toBe("Polévky");
    expect(k.items.every((i) => i.links.map((l) => l.label).join() === "Plakát A4,Plakát A3,Náhled do mobilu")).toBe(true);
  });
  it("nový soubor bez karty se neztratí", () => {
    const f = leafletFolders({ ...LETAKY_MANIFEST, "plakaty-kavarny": [...LETAKY_MANIFEST["plakaty-kavarny"], "novy-letak.pdf"] }).find((x) => x.key === "kavarny")!;
    expect(f.items.some((i) => i.links[0].download === "novy-letak.pdf")).toBe(true);
  });
  it("trhy jsou z Disku", () => {
    expect(leafletFolders({}).map((f) => f.key)).toEqual(["trhy"]);
  });
});

describe("staré složky", () => {
  it("stará složka kavarny a zdrojová plakaty-kavarny nejsou samostatné složky", () => {
    const keys = leafletFolders(LETAKY_MANIFEST).map((f) => f.key);
    expect(keys).toEqual(["kavarny", "hospody", "trhy", "fenster-cafe"]);
  });
});
