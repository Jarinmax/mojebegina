import { describe, expect, it } from "vitest";
import { endsSoon, guessFolder, guessStatus } from "./shared";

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
