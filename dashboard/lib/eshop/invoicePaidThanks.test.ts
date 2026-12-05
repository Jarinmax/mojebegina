import { describe, expect, it } from "vitest";
import { isCustomerMailTime } from "./invoicePaidThanks";
import { customerInvoicePaidThanksEmail } from "./email/templates";

describe("isCustomerMailTime", () => {
  it("sobota ne, pondělí 9:00 ano, 8:59 ne, 18:00 ne", () => {
    expect(isCustomerMailTime(new Date("2026-12-05T10:00:00Z"))).toBe(false);
    expect(isCustomerMailTime(new Date("2026-12-07T08:00:00Z"))).toBe(true);
    expect(isCustomerMailTime(new Date("2026-12-07T07:59:00Z"))).toBe(false);
    expect(isCustomerMailTime(new Date("2026-12-07T17:00:00Z"))).toBe(false);
  });
  it("svátek 24. 12. ne", () => {
    expect(isCustomerMailTime(new Date("2026-12-24T10:00:00Z"))).toBe(false);
  });
});

describe("customerInvoicePaidThanksEmail", () => {
  it("má číslo faktury, částku a telefon", () => {
    const m = customerInvoicePaidThanksEmail({ invoiceNumber: "20260222", amountKc: 758, paidDate: "2026-12-05", customerName: "Milan Kašpárek" }, { baseUrl: "https://moje.begina.cz", withheld: [], test: false });
    expect(m.subject).toContain("20260222");
    expect(m.text).toContain("758");
    expect(m.text).toContain("5. 12. 2026");
    expect(m.text).toContain("+420 774 199 975");
    expect(m.html).toContain("+420 774 199 975");
  });
});
