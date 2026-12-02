// Vlastní prodeje — odměna 10 % jen z potvrzených prodejů, validace formuláře.
import { describe, expect, it } from "vitest";
import { monthlyStatements } from "../jardaRewardsValidation";
import { ownSaleLines, validateSale, type OwnSale } from "../sellerSalesValidation";

const sale = (over: Partial<OwnSale>): OwnSale => ({
  id: "s",
  soldOn: "2030-03-10",
  itemName: "Sirup 650 ml",
  quantity: 2,
  unitPriceKc: 199,
  totalKc: 398,
  paidTo: "begina",
  customer: null,
  confirmedAt: new Date("2030-03-11T10:00:00Z"),
  rejectedAt: null,
  ...over,
});

describe("ownSaleLines", () => {
  it("10 % z potvrzených prodejů podle měsíce prodeje; nepotvrzené a zrušené se nepočítají", () => {
    const lines = ownSaleLines([
      sale({ id: "a" }),
      sale({ id: "b", soldOn: "2030-02-28", quantity: 1, unitPriceKc: 85, totalKc: 85, customer: "Kavárna" }),
      sale({ id: "c", confirmedAt: null }),
      sale({ id: "d", rejectedAt: new Date("2030-03-12T10:00:00Z") }),
    ]);
    expect(lines.map((l) => [l.orderId, l.month, l.kind, l.baseKc, l.percent, l.amountKc, l.customer])).toEqual([
      ["b", "2030-02", "own_sale", 85, 10, 8.5, "Vlastní prodej: 1× Sirup 650 ml (Kavárna)"],
      ["a", "2030-03", "own_sale", 398, 10, 39.8, "Vlastní prodej: 2× Sirup 650 ml"],
    ]);
  });

  it("vlastní prodeje se přičtou do měsíčního vyúčtování", () => {
    const statements = monthlyStatements([], ownSaleLines([sale({ id: "a" }), sale({ id: "b", totalKc: 100, unitPriceKc: 50 })]));
    expect(statements.map((s) => [s.month, s.totalKc, s.lines.length])).toEqual([["2030-03", 49.8, 2]]);
  });
});

describe("validateSale", () => {
  const ok = { soldOn: "2030-03-10", quantity: 1, unitPriceKc: 199, paidTo: "bistro", itemName: "Sirup" };
  it("přijme platný prodej, odmítne budoucí datum, nulový počet, záporné ceny a neznámou platbu", () => {
    expect(validateSale(ok, "2030-03-10")).toBeNull();
    expect(validateSale(ok, "2030-03-09")).toMatch(/budoucnu/);
    expect(validateSale({ ...ok, quantity: 0 }, "2030-03-10")).toMatch(/kusů/);
    expect(validateSale({ ...ok, quantity: 1.5 }, "2030-03-10")).toMatch(/kusů/);
    expect(validateSale({ ...ok, unitPriceKc: -1 }, "2030-03-10")).toMatch(/Cena/);
    expect(validateSale({ ...ok, paidTo: "hotove" }, "2030-03-10")).toMatch(/zaplatil/);
    expect(validateSale({ ...ok, itemName: " " }, "2030-03-10")).toMatch(/prodal/);
    expect(validateSale({ ...ok, soldOn: "2030-13-01" }, "2030-03-10")).toMatch(/datum/);
  });
});
