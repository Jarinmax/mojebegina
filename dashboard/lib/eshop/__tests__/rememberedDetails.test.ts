import { describe, expect, it } from "vitest";
import { parseRemembered, pickRemembered } from "../rememberedDetails";

describe("zapamatované údaje v pokladně", () => {
  it("uloží jen kontakt a adresy, ne souhlasy ani platbu", () => {
    const picked = pickRemembered({ name: "Jana", email: "a@b.cz", termsAccepted: true, paymentMethodId: "karta", companyPurchase: true, billingIco: "12345678" });
    expect(picked).toEqual({ name: "Jana", email: "a@b.cz", companyPurchase: true, billingIco: "12345678" });
  });
  it("rozbitý nebo cizí obsah zahodí", () => {
    expect(parseRemembered("{nejson")).toBeNull();
    expect(parseRemembered(JSON.stringify({ name: "bez e-mailu" }))).toBeNull();
    expect(parseRemembered(null)).toBeNull();
  });
  it("načte platný záznam", () => {
    expect(parseRemembered(JSON.stringify({ email: "kavarna@x.cz", billingCity: "Praha", hack: "<script>" }))).toEqual({ email: "kavarna@x.cz", billingCity: "Praha" });
  });
});
