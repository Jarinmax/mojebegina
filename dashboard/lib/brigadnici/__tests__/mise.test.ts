import { describe, expect, it } from "vitest";
import { daysLabel, points, streakDays } from "../mise";

describe("mise", () => {
  it("body", () => {
    expect(points(2, 5)).toBe(20);
    expect(points(3, 3)).toBe(80);
    expect(points(0, 0)).toBe(0);
  });
  it("série dní", () => {
    const rows = [
      { day: "2026-12-02", total: 3, done: 1 },
      { day: "2026-12-01", total: 2, done: 2 },
      { day: "2026-11-28", total: 4, done: 4 },
      { day: "2026-11-27", total: 4, done: 3 },
    ];
    expect(streakDays(rows, "2026-12-02")).toBe(2);
    expect(streakDays([{ day: "2026-12-02", total: 2, done: 2 }, ...rows.slice(1)], "2026-12-02")).toBe(3);
    expect(streakDays([], "2026-12-02")).toBe(0);
  });
  it("skloňování", () => {
    expect([daysLabel(0), daysLabel(1), daysLabel(3), daysLabel(5)]).toEqual(["0 dní", "1 den", "3 dny", "5 dní"]);
  });
});
