import { describe, expect, it } from "vitest";
import { saleGroupOf } from "../saleShared";

describe("saleGroupOf", () => {
  it("rozdělí sirupy podle objemu", () => {
    expect(saleGroupOf("sirupy", 3000)).toBe("sirupy3");
    expect(saleGroupOf("sirupy", 500)).toBe("sirupy500");
  });
  it("polévky a koktejly", () => {
    expect(saleGroupOf("polevky", 3000)).toBe("polevky");
    expect(saleGroupOf("koktejly", 3000)).toBe("svaraky");
    expect(saleGroupOf("caje", 3000)).toBe("caje");
  });
});
