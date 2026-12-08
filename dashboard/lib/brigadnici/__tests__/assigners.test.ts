import { describe, expect, it } from "vitest";
import { helperTaskDayAllowed } from "../assigners";

describe("helperTaskDayAllowed", () => {
  it("dnes až 30 dní dopředu", () => {
    expect(helperTaskDayAllowed("2026-12-08", "2026-12-08")).toBe(true);
    expect(helperTaskDayAllowed("2027-01-07", "2026-12-08")).toBe(true);
    expect(helperTaskDayAllowed("2027-01-08", "2026-12-08")).toBe(false);
    expect(helperTaskDayAllowed("2026-12-07", "2026-12-08")).toBe(false);
    expect(helperTaskDayAllowed("8. 12.", "2026-12-08")).toBe(false);
  });
});
