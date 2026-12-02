import { describe, expect, it } from "vitest";
import { waHref, waPhone, whatsappTemplates } from "../whatsappTemplates";

describe("whatsappTemplates", () => {
  it("české číslo dostane předvolbu 420", () => {
    expect(waPhone("724 223 594")).toBe("420724223594");
    expect(waPhone("+420 724 223 594")).toBe("420724223594");
    expect(waPhone("00420724223594")).toBe("420724223594");
    expect(waPhone("12345")).toBeNull();
    expect(waPhone(null)).toBeNull();
  });
  it("zprávy mají odkazy a podpis obchodníka", () => {
    const [a, b] = whatsappTemplates("Jaroslav Blahout", "+420 724 223 594");
    expect(a.text).toContain("https://begina.cz/polevka-s-sebou");
    expect(b.text).toContain("https://begina.cz/pro-kavarny");
    expect(a.text).toContain("Jaroslav Blahout, Begina, +420 724 223 594");
    expect(waHref("420724223594", "a b")).toBe("https://wa.me/420724223594?text=a%20b");
  });
});
