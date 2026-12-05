import { describe, expect, it } from "vitest";
import { checkEmail, checkPhone, suggestEmail } from "../contactValidation";

describe("checkPhone (Lucie 5. 12. 2026)", () => {
  it.each(["777 123 456", "+420 777 123 456", "+420777123456", "00420 608 309 579", "602-123-456", "+421 905 123 456", "0905 123 456".replace(/^0/, "+421 "), "+49 151 23456789", "+420 600 000 000"])(
    "přijme %s",
    (n) => expect(checkPhone(n).ok).toBe(true),
  );
  it.each(["888", "", "zavolejte", "888 888 888", "123 456 789", "077 123 456", "777 123 45", "777 123 4567", "+420 888 888 888", "+1 11"])(
    "odmítne %s",
    (n) => expect(checkPhone(n).ok).toBe(false),
  );
  it("normalizuje české číslo", () => {
    expect(checkPhone("777123456")).toEqual({ ok: true, normalized: "+420 777 123 456" });
  });
});

describe("checkEmail", () => {
  it.each(["jana.novakova@seznam.cz", "info@begina.cz", "a+b@gmail.com"])("přijme %s", (e) => expect(checkEmail(e).ok).toBe(true));
  it.each(["jana@seznam", "jana@@seznam.cz", "jana seznam.cz", "jana@.cz", "jana..x@seznam.cz", "@seznam.cz"])("odmítne %s", (e) =>
    expect(checkEmail(e).ok).toBe(false),
  );
});

describe("suggestEmail", () => {
  it("opraví překlepy v doméně", () => {
    expect(suggestEmail("jana@gmial.com")).toBe("jana@gmail.com");
    expect(suggestEmail("jana@seznam.cy")).toBe("jana@seznam.cz");
    expect(suggestEmail("jana@sezanm.cz")).toBe("jana@seznam.cz");
    expect(suggestEmail("jana@emial.cz")).toBe("jana@email.cz");
  });
  it("nesahá na správné nebo neznámé domény", () => {
    expect(suggestEmail("jana@seznam.cz")).toBeNull();
    expect(suggestEmail("jana@email.com")).toBeNull();
    expect(suggestEmail("jana@kavarna-u-lipy.cz")).toBeNull();
    expect(suggestEmail("jana")).toBeNull();
  });
});
