import { describe, expect, it } from "vitest";
import { handoverInvoiceMessage } from "../handoverInvoiceNote";

describe("handoverInvoiceMessage", () => {
  const now = new Date("2026-12-07T12:24:00Z");
  it("bez faktury", () => expect(handoverInvoiceMessage(null, now)).toBe("Uloženo."));
  it("odeslaná dřív – znovu se neposílá", () =>
    expect(handoverInvoiceMessage({ number: "20260231", sentAt: new Date("2026-12-05T13:54:49Z") }, now)).toBe(
      "Uloženo. Faktura 20260231 už byla zákazníkovi odeslána 5. 12. – znovu se neposílá."
    ));
  it("odeslaná právě teď", () =>
    expect(handoverInvoiceMessage({ number: "20260240", sentAt: new Date("2026-12-07T12:24:02Z") }, now)).toContain("právě odešla"));
  it("vystavená, neodeslaná", () =>
    expect(handoverInvoiceMessage({ number: "20260240", sentAt: null }, now)).toContain("zatím neodešla"));
});
