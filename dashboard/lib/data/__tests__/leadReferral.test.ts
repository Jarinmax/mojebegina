import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: {} }));
vi.mock("../leads", () => ({ createLead: vi.fn(), requireCrmContext: vi.fn() }));
import { nextWorkdayMorning } from "../leadReferral";

describe("nextWorkdayMorning", () => {
  it("ve středu → čtvrtek 9:30", () => {
    expect(nextWorkdayMorning(new Date("2026-12-02T17:00:00Z")).toISOString()).toBe("2026-12-03T08:30:00.000Z");
  });
  it("v pátek → pondělí 9:30", () => {
    expect(nextWorkdayMorning(new Date("2026-12-04T10:00:00Z")).toISOString()).toBe("2026-12-07T08:30:00.000Z");
  });
});
