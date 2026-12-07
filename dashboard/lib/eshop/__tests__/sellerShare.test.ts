import { describe, expect, it } from "vitest";
import { sellerShareLinks, sellerShareText } from "../sellerShare";

describe("sellerShare", () => {
  const text = sellerShareText({
    orderNumber: 70000040,
    totalKc: 2067,
    variableSymbol: "70000040",
    account: "2402767350/2010",
    statusUrl: "https://begina.cz/objednavka/abc",
    sellerName: "Jaroslav Blahout",
    sellerPhone: "+420 777 000 000",
  });
  it("text má částku, účet, VS, odkaz a podpis", () => {
    expect(text).toMatch(/č\. 70000040 na 2\s067,00 Kč/);
    expect(text).toContain("účet 2402767350/2010");
    expect(text).toContain("VS 70000040");
    expect(text).toContain("https://begina.cz/objednavka/abc");
    expect(text).toContain("Jaroslav Blahout, Begina, +420 777 000 000");
  });
  it("odkazy WhatsApp a SMS s českým číslem", () => {
    const l = sellerShareLinks("604 168 146", text);
    expect(l.whatsappHref).toMatch(/^https:\/\/wa\.me\/420604168146\?text=/);
    expect(l.smsHref).toMatch(/^sms:\+420604168146\?&body=/);
  });
  it("bez telefonu žádné odkazy", () => {
    const l = sellerShareLinks(null, text);
    expect(l.whatsappHref).toBeNull();
    expect(l.smsHref).toBeNull();
  });
});

import { nextWorkingDay } from "../sellerOrderShared";
describe("nextWorkingDay", () => {
  it("pondělí → úterý", () => expect(nextWorkingDay(new Date("2026-12-07T13:00:00Z"))).toBe("2026-12-08"));
  it("pátek → pondělí", () => expect(nextWorkingDay(new Date("2026-12-11T13:00:00Z"))).toBe("2026-12-14"));
});
