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
        { customer: "Café Cats", kind: "commission", label: "Nový zákazník", baseKc: 4380, percent: 5, amountKc: 219, orderNumber: "70000011", invoiceNumber: "20260211", date: "2026-12-10" },
        { customer: "Café Cats", kind: "bonus", label: "Bonus 15 000 Kč", baseKc: 0, percent: null, amountKc: 1000 },
      ],
      olderUnpaid: [{ month: "2026-10", openKc: 162.15 }],
      pendingProposals: 2,
    });
    expect(e.subject).toContain("prosinec 2026");
    expect(e.subject).toContain("1 219,00 Kč");
    expect(e.text).toContain("říjen 2026: 162,15 Kč");
    expect(e.text).toContain("Celkem k výplatě do 15. 1.: 1 381,15 Kč");
    expect(e.text).toContain("vystavte doklad");
    expect(e.text).toContain("+420 774 199 975");
  });
});

import { describeLine } from "../jardaMonthlyEmail";
describe("řádek", () => {
  it("datum, objednávka, faktura", () => {
    expect(describeLine({ customer: "Tatiana Lisichkina", kind: "commission", label: "5 % ze zboží", baseKc: 1516, percent: 5, amountKc: 75.8, orderNumber: "70000011", invoiceNumber: "20260211", date: "2026-11-10" }))
      .toBe("Tatiana Lisichkina (10. 11., objednávka 70000011, faktura 20260211) – 5 % z 1 516,00 Kč = 75,80 Kč");
  });
});
