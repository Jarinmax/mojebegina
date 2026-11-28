import { describe, expect, it } from "vitest";
import { buildCafeOverview, inSeason, type CafeInvoice } from "../cafeOverview";

const inv = (number: string, date: string, ico: string, kc: number, ship = 0): CafeInvoice => ({
  number,
  date,
  ico,
  name: `Firma ${ico}`,
  lines: [{ name: "Dýňová polévka – 3 l", quantity: 1, totalKc: kc }, ...(ship ? [{ name: "Chlazená přeprava", quantity: 1, totalKc: ship }] : [])],
});

describe("inSeason", () => {
  it("duben–říjen i přes Nový rok", () => {
    expect(inSeason(11, 4, 10)).toBe(false);
    expect(inSeason(6, 4, 10)).toBe(true);
    expect(inSeason(1, 11, 2)).toBe(true);
    expect(inSeason(5, null, null)).toBe(true);
  });
});

describe("buildCafeOverview", () => {
  const today = "2026-11-28";
  const invoices: CafeInvoice[] = [
    inv("1", "2026-10-01", "111", 379),
    inv("2", "2026-10-15", "111", 379),
    inv("3", "2026-10-29", "111", 379),
    inv("4", "2026-11-20", "222", 758, 200),
    inv("5", "2026-11-25", "222", 758),
    inv("6", "2026-06-01", "333", 1000),
    inv("7", "2026-07-01", "333", 1000),
    inv("8", "2026-08-01", "333", 1000),
    { number: "9", date: "2026-07-21", ico: "444", name: "81 klima", lines: [{ name: "Montáž klimatizace", quantity: 1, totalKc: 63032 }] },
  ];
  const { rows, monthly } = buildCafeOverview(
    invoices,
    [{ ico: "333", status: "seasonal", seasonFrom: 4, seasonTo: 10, note: null }],
    new Map(),
    [],
    [],
    today,
  );
  it("montáže vynechá", () => expect(rows.find((r) => r.ico === "444")).toBeUndefined());
  it("interval a měl by objednat", () => {
    const r = rows.find((x) => x.ico === "111")!;
    expect(r.intervalDays).toBe(14);
    expect(r.daysSinceLast).toBe(30);
    expect(r.shouldOrder).toBe(true);
    expect(r.state).toBe("active");
  });
  it("doprava a zisk", () => {
    const r = rows.find((x) => x.ico === "222")!;
    expect(r.totalKc).toBe(1716);
    expect(r.shippingKc).toBe(200);
    expect(r.profitKc).toBeCloseTo(1516 * 0.7, 0);
  });
  it("sezónní mimo sezónu", () => {
    const r = rows.find((x) => x.ico === "333")!;
    expect(r.state).toBe("seasonal");
    expect(r.shouldOrder).toBe(false);
  });
  it("měsíce", () => expect(monthly.map((m) => m.month)).toContain("2026-11"));
});
