import { describe, expect, it } from "vitest";
import { availableRewardKc, isReferralCode, newReferralCode, referralCodeLabel, referralLink, REWARD_CODE } from "../referral";
import { couponDisplayName, evaluateCoupons, type Coupon } from "../coupons";

describe("doporučení – kód", () => {
  it("nový kód má tvar dop-xxxxxx a projde kontrolou", () => {
    for (let i = 0; i < 50; i += 1) expect(isReferralCode(newReferralCode())).toBe(true);
  });
  it("bez 0, O, 1, I, L", () => {
    expect(isReferralCode("dop-o0i1l2")).toBe(false);
    expect(isReferralCode("dop-abc23")).toBe(false);
  });
  it("zobrazení a odkaz", () => {
    expect(referralCodeLabel("dop-ab23cd")).toBe("DOP-AB23CD");
    expect(referralLink("https://begina.cz/", "dop-ab23cd")).toBe("https://begina.cz/kosik?kod=DOP-AB23CD");
  });
});

describe("doporučení – odměna", () => {
  it("300 Kč za každou zaplacenou kavárnu minus využité", () => {
    expect(availableRewardKc(0, 0)).toBe(0);
    expect(availableRewardKc(2, 0)).toBe(600);
    expect(availableRewardKc(2, 450)).toBe(150);
    expect(availableRewardKc(1, 900)).toBe(0);
  });
  it("názvy v košíku", () => {
    expect(couponDisplayName({ code: REWARD_CODE })).toBe("Odměna za doporučení");
    expect(couponDisplayName({ code: "dop-ab23cd" })).toBe("Doporučení DOP-AB23CD");
  });
});

describe("doporučení – vyhodnocení kuponu", () => {
  const base: Coupon = {
    code: "dop-ab23cd", discountType: "fixed_cart", amount: 200, freeShipping: false, expiresAt: null,
    minimumAmountKc: 1500, maximumAmountKc: null, individualUse: false, productSlugs: [], excludedProductSlugs: [],
    categorySlugs: [], excludedCategorySlugs: [], emailRestrictions: [], usageLimit: null, usageLimitPerUser: 1, limitUsageToXItems: null,
  };
  const input = (coupon: Coupon, subtotalKc: number) => ({
    lines: [],
    subtotalKc,
    index: {} as never,
    coupons: new Map([[coupon.code, coupon]]),
    usage: new Map(),
    email: "nova@kavarna.cz",
    now: new Date(),
  });
  it("blokovaný kód vrátí důvod", () => {
    const r = evaluateCoupons(["dop-ab23cd"], input({ ...base, blockedReason: "Vlastní kód nejde." }, 2000));
    expect(r).toEqual({ ok: false, code: "dop-ab23cd", error: "Vlastní kód nejde." });
  });
  it("pod 1 500 Kč neplatí", () => {
    const r = evaluateCoupons(["dop-ab23cd"], input(base, 1200));
    expect(r.ok).toBe(false);
  });
  it("chybějící odměna má vlastní hlášku", () => {
    const r = evaluateCoupons([REWARD_CODE], { ...input(base, 2000), coupons: new Map() });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("odměnu za doporučení");
  });
});
