import { describe, expect, it } from "vitest";
import { applyPartnerTiers, customersFromLines, groupCosts, normalizeProduct, productsFromLines, tierLabel, type InvoiceLineRow } from "../monthOverview";
import type { EconomyRow } from "../economy";

const row = (title: string, counterparty: string, amountHal: number): EconomyRow => ({ id: title + counterparty, kind: "cost", entryDate: "2026-11-05", title, counterparty, amountHal, amountNoShippingHal: null, paymentForm: null, invoiceNumber: null, note: null, source: "manual" });
const line = (customerKey: string, number: string, item: string, totalKc: number, quantity = 1): InvoiceLineRow => ({ source: "MojeBegina", number, issueDate: "2026-11-05", customerKey, customerName: customerKey, email: null, item, quantity, totalKc });

describe("Měsíc v kostce", () => {
  it("úroveň jen z e-shopu: zákazník mimo e-shop má –, e-shopový podle IČO nebo e-mailu", () => {
    const c = customersFromLines([line("03583023", "1", "Dýňová polévka", 9000), line("05249937", "2", "Dýňová polévka", 9000), line("a@b.cz", "3", "Kulajda", 6000)]);
    const t = applyPartnerTiers(c, [{ key: "ico:05249937", emails: ["x@y.cz"], goodsKc: 8002 }, { key: "email:a@b.cz", emails: ["a@b.cz"], goodsKc: 6000 }]);
    expect(Object.fromEntries(t.map((r) => [r.key, r.tier]))).toEqual({ "03583023": "–", "05249937": "5 %", "a@b.cz": "3 %" });
  });
  it("náklady: Apple předplatné není doprava (ppl), mletá vanilka není leták", () => {
    const groups = groupCosts([row("idoklad (předplatné přes apple)", "Apple", 100), row("vanilka mletá 2 × 100 g", "Allegro", 200), row("letáky", "COPY GENERAL", 300)]);
    const by = Object.fromEntries(groups.map((g) => [g.key, g.totalHal]));
    expect(by).toEqual({ software: 100, suroviny: 200, reklama: 300 });
  });
  it("náklady: zboží do bistra z Lidlu je bistro, nafta auto, sáčky obaly, cukr suroviny", () => {
    const groups = groupCosts([row("zboží do bistra", "Lidl", 100), row("diesel", "ORLEN", 200), row("sáčky doypack 250 ml", "Obalia.cz", 300), row("třtinový cukr", "Prodejna bylin", 400), row("utahovák", "Lidl", 50)]);
    const by = Object.fromEntries(groups.map((g) => [g.key, g.totalHal]));
    expect(by).toEqual({ bistro: 100, auto: 200, obaly: 300, suroviny: 400, ostatni: 50 });
  });
  it("produkty: sjednocené názvy z e-shopu a balení", () => {
    expect(normalizeProduct("Dýňová polévka – Begina 3 l")).toEqual({ product: "Dýňová polévka", pack: "3 l" });
    expect(normalizeProduct("Rajčatová polévka s řepou")).toEqual({ product: "Rajčatová polévka s červenou řepou", pack: "3 l" });
    expect(normalizeProduct("Rajčatová")).toEqual({ product: "Tomatová polévka", pack: "3 l" });
    expect(normalizeProduct("Meduňkový sirup s levandulí – 650 ml")).toEqual({ product: "Meduňkový sirup s levandulí", pack: "650 ml" });
    const p = productsFromLines([line("a", "1", "Dýňová polévka", 758, 2), line("a", "1", "Dýňová polévka – 3 l", 379), line("a", "1", "Doprava", 267), line("a", "1", "Sleva", -50)]);
    expect(p).toEqual([{ product: "Dýňová polévka", pack: "3 l", quantity: 3, totalKc: 1137 }]);
  });
  it("zákazníci: doprava zvlášť, sleva odečtená ze zboží, úroveň", () => {
    const c = customersFromLines([line("x", "1", "Kulajda", 6000), line("x", "2", "Chlazená doprava", 267), line("x", "2", "Sleva", -500), line("y", "3", "Montáž klimatizace", 9000)]);
    expect(c).toEqual([{ key: "x", name: "x", email: null, invoices: ["1", "2"], totalKc: 5767, goodsKc: 5500, shippingKc: 267, tier: "–" }]);
    expect(tierLabel(20001)).toBe("individuální dohoda");
  });
});
