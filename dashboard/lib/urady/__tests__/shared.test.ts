import { describe, expect, it } from "vitest";
import { deadlineState, sortLetters, validateLetter } from "../shared";
import { uradyStorageKey } from "../uploadLink";
import { LETTER_PATH } from "../shared";

describe("Úřady a dopisy (Lucie 7. 12. 2026)", () => {
  it("lhůta: hoří do 7 dní, prošlá, v pořádku", () => {
    expect(deadlineState("2026-12-10", "2026-12-07")).toBe("soon");
    expect(deadlineState("2026-12-22", "2026-12-07")).toBe("ok");
    expect(deadlineState("2026-12-01", "2026-12-07")).toBe("past");
    expect(deadlineState(null, "2026-12-07")).toBe("none");
  });
  it("řazení: běžící lhůty první, pak nejnovější doručené", () => {
    const rows = [
      { id: "a", deadlineOn: null, deliveredOn: "2026-12-07" },
      { id: "b", deadlineOn: "2026-12-30", deliveredOn: "2026-11-01" },
      { id: "c", deadlineOn: "2026-12-10", deliveredOn: "2026-10-01" },
      { id: "d", deadlineOn: "2026-11-01", deliveredOn: "2026-12-01" },
    ];
    expect(sortLetters(rows, "2026-12-07").map((r) => r.id)).toEqual(["c", "b", "a", "d"]);
  });
  it("kontrola vstupu", () => {
    expect(validateLetter({ folder: "socialka", title: "Usnesení", deliveredOn: "2026-12-07", vs: "11658165" }).ok).toBe(true);
    expect(validateLetter({ folder: "xx", title: "a" }).ok).toBe(false);
    expect(validateLetter({ folder: "socialka", title: "" }).ok).toBe(false);
    expect(validateLetter({ folder: "socialka", title: "a", deadlineOn: "22. 12." }).ok).toBe(false);
  });
  it("úložiště z asistenta projde stejnou kontrolou cesty jako ruční nahrání", () => {
    expect(LETTER_PATH.test(uradyStorageKey("a".repeat(64), "application/pdf"))).toBe(true);
  });
});
