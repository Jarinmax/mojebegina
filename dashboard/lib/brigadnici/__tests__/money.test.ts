import { describe, expect, it } from "vitest";
import { earnings, weekStart } from "../money";

describe("výdělek brigádníka", () => {
  it("týden začíná pondělím", () => {
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // pondělí
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // neděle
  });
  it("dnes, týden, měsíc, vyplaceno, zbývá", () => {
    const e = earnings(
      [
        { day: "2026-11-27", amountKc: 500, note: null },
        { day: "2026-11-30", amountKc: 500, note: null },
        { day: "2026-12-01", amountKc: 600, note: null },
      ],
      [{ paidOn: "2026-11-30", amountKc: 500, note: null }],
      "2026-12-01",
    );
    expect(e).toEqual({ todayKc: 600, weekKc: 1100, monthKc: 600, totalKc: 1600, paidKc: 500, owedKc: 1100 });
  });
  it("dnes ještě nepotvrzeno", () => {
    expect(earnings([], [], "2026-12-01").todayKc).toBeNull();
  });
});

import { monthSummaries, nextMonth, prevMonth } from "../money";
describe("měsíční výplata", () => {
  it("přelom roku", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(prevMonth("2027-01")).toBe("2026-12");
  });
  it("výdělek − zálohy − výplata, výplata 15. dalšího měsíce", () => {
    const s = monthSummaries(
      [
        { day: "2026-11-28", amountKc: 500 },
        { day: "2026-12-01", amountKc: 500 },
        { day: "2026-12-02", amountKc: 500 },
      ],
      [
        { amountKc: 300, kind: "zaloha", forMonth: "2026-12" },
        { amountKc: 500, kind: "vyplata", forMonth: "2026-11" },
      ],
      "2026-12-02",
    );
    expect(s).toEqual([
      { month: "2026-12", earnedKc: 1000, advancesKc: 300, settledKc: 0, toPayKc: 700, payDay: "2027-01-15" },
      { month: "2026-11", earnedKc: 500, advancesKc: 0, settledKc: 500, toPayKc: 0, payDay: "2026-12-15" },
    ]);
  });
});
