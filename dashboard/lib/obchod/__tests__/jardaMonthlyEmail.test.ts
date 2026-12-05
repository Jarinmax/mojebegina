import { describe, expect, it } from "vitest";
import { isSendDay, jardaMonthlyEmail, previousMonth } from "../jardaMonthlyEmail";

describe("provize Jardy – měsíční e-mail", () => {
  it("posílá 1. pracovní den od 2. dne", () => {
    // leden 2027: 1. svátek, 2.–3. víkend → pondělí 4.
    expect(isSendDay({ year: 2027, month: 1, day: 2 })).toBe(false);
    expect(isSendDay({ year: 2027, month: 1, day: 4 })).toBe(true);
    expect(isSendDay({ year: 2027, month: 1, day: 5 })).toBe(false);
    // únor 2027: úterý 2.
    expect(isSendDay({ year: 2027, month: 2, day: 2 })).toBe(true);
    expect(isSendDay({ year: 2027, month: 2, day: 1 })).toBe(false);
  });
  it("minulý měsíc přes rok", () => expect(previousMonth({ year: 2027, month: 1 }).key).toBe("2026-12"));
  it("obsah", () => {
    const e = jardaMonthlyEmail({
      year: 2026, month: 12,
      lines: [
        { customer: "Café Cats", kind: "commission", label: "Nový zákazník", baseKc: 4380, percent: 5, amountKc: 219 },
        { customer: "Café Cats", kind: "bonus", label: "Bonus 15 000 Kč", baseKc: 0, percent: null, amountKc: 1000 },
      ],
      pendingProposals: 2, remainingKc: 1219,
    });
    expect(e.subject).toContain("prosinec 2026");
    expect(e.subject).toContain("1 219,00 Kč");
    expect(e.text).toContain("do 15. 1.");
    expect(e.text).toContain("+420 774 199 975");
  });
});
