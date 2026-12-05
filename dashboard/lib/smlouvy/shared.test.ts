import { describe, expect, it } from "vitest";
import { endsSoon, guessFolder, guessStatus, supersededIds } from "./shared";

describe("smlouvy", () => {
  it("odhadne složku podle názvu", () => {
    expect(guessFolder("Jarda Blahout – Dohoda o odměňování prodejce ze dne 14. 11. 2026")).toBe("spoluprace");
    expect(guessFolder("Sklad Vitice – návrhy smluv (Ing. Jandl, Jarda Blahout, Marek)")).toBe("najem");
    expect(guessFolder("DPP s Dominikou")).toBe("brigadnici");
    expect(guessFolder("Něco jiného")).toBe("ostatni");
    expect(guessStatus("Sklad Vitice – návrhy smluv")).toBe("draft");
  });
  it("upozorní měsíc před koncem, ne u ukončených", () => {
    expect(endsSoon({ validTo: "2026-12-31", status: "signed" }, "2026-12-05")).toBe(true);
    expect(endsSoon({ validTo: "2027-03-01", status: "signed" }, "2026-12-05")).toBe(false);
    expect(endsSoon({ validTo: "2026-12-31", status: "ended" }, "2026-12-05")).toBe(false);
    expect(endsSoon({ validTo: null, status: "signed" }, "2026-12-05")).toBe(false);
  });
});

describe("jedna karta za dokument (Lucie 5. 12. 2026)", () => {
  const titles = [
    "FINÁLNÍ k tisku: podnájem Marek v4 (jméno rukou) + Jarda Blahout v3",
    "FINÁLNÍ v3 podnájemní smlouvy – Marek a Jarda (kauce: elektřina dle konečného odečtu)",
    "FINÁLNÍ k podpisu: Dodatek č. 1 bistro v9 + nájem skladů v5 (Jandl)",
    "FINÁLNÍ k podpisu: Dodatek č. 1 bistro v7 (s DPH) + nájem skladů v4",
    "Nájemní smlouva sklady Vitice (Jandl → Jarin) – návrh v2",
    "Dodatek č. 1 k nájemní smlouvě bistro (Jandl) – návrh v2",
    "Nájemní smlouva – bistro Vitice 119 (Ing. Jandl), podepsaný sken 4. 3. 2026 (PDF)",
    "Nájemní smlouva – bistro Vitice 119 (Ing. Jandl), finální znění podepsané 4. 3. 2026 (PDF)",
    "Sklad Vitice – návrhy smluv (Ing. Jandl, Jarda Blahout, Marek)",
    "Smlouva o spolupráci Jarin – Jarda Blahout – FINÁLNÍ čitelná verze (schválena Lucií 5. 12. 17:13)",
    "Smlouva o spolupráci Jarin – Jarda Blahout, jednoduchá verze (návrh, nepodepsáno)",
    "Jarda Blahout – Dohoda o odměňování prodejce ze dne 14. 11. 2026 (PDF)",
  ];
  it("nejnovější verze zůstane, starší do archivu", () => {
    const old = supersededIds(titles.map((title, i) => ({ id: String(i), title })));
    expect([...old].sort()).toEqual(["1", "3", "5", "7", "8", "10"].sort());
  });
  it("„finální k podpisu“ není podepsaná", () => {
    expect(guessStatus("FINÁLNÍ k podpisu: Dodatek č. 1 bistro v9")).toBe("draft");
    expect(guessStatus("Nájemní smlouva – bistro, podepsaný sken 4. 3. 2026")).toBe("signed");
    expect(guessStatus("Smlouva o spolupráci – návrh, nepodepsáno")).toBe("draft");
    expect(guessStatus("Jarda Blahout – Dohoda o odměňování prodejce ze dne 14. 11. 2026")).toBe("signed");
  });
});
