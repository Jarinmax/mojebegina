import { describe, expect, it } from "vitest";
import { validateLineEdit, validateNewLine } from "../batches";

describe("validateLineEdit", () => {
  it("přijme počet a datum po výrobě", () => {
    expect(validateLineEdit({ quantity: "9", bestBefore: "2027-05-02" }, "2026-12-02")).toEqual({ ok: true, value: { quantity: 9, bestBefore: "2027-05-02" } });
  });
  it("odmítne nulu a datum před výrobou", () => {
    expect(validateLineEdit({ quantity: 0, bestBefore: "" }, "2026-12-02").ok).toBe(false);
    expect(validateLineEdit({ quantity: 5, bestBefore: "2026-12-01" }, "2026-12-02").ok).toBe(false);
    expect(validateLineEdit({ quantity: 5, bestBefore: "2027-02-30" }, "2026-12-02").ok).toBe(false);
  });
});

describe("validateNewLine", () => {
  it("přidá chybějící balení", () => {
    expect(validateNewLine({ volumeMl: "3000", quantity: "1", bestBefore: "2027-05-24" }, "2026-12-05", [650])).toEqual({
      ok: true,
      value: { volumeMl: 3000, quantity: 1, bestBefore: "2027-05-24" },
    });
  });
  it("nepustí stejné balení dvakrát ani neznámé", () => {
    expect(validateNewLine({ volumeMl: 650, quantity: 1 }, "2026-12-05", [650]).ok).toBe(false);
    expect(validateNewLine({ volumeMl: 750, quantity: 1 }, "2026-12-05", []).ok).toBe(false);
  });
});
