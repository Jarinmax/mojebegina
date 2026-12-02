import { describe, expect, it } from "vitest";
import { dateForCode, mondayOf, nextMonday, weekDays, weekLabel } from "../menuShared";

describe("menuShared", () => {
  it("týden", () => {
    expect(mondayOf("2026-12-02")).toBe("2026-11-30");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30");
    expect(nextMonday("2026-12-02")).toBe("2026-12-07");
    expect(weekLabel("2026-12-07")).toBe("7.–13. 12.");
    expect(weekLabel("2026-12-28")).toBe("28. 12. – 3. 1.");
    expect(weekDays("2026-12-07")[6]).toMatchObject({ date: "2026-12-13", name: "Neděle" });
    expect(dateForCode("2026-12-07", "pa")).toBe("2026-12-11");
  });
});
