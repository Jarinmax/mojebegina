import { describe, expect, it } from "vitest";
import { availableRewards, isReferralCode, newReferralCode, referralCodeLabel, referralLink, REWARD_CODE } from "../referral";
import { couponDisplayName } from "../coupons";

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

describe("doporučení – odměna (polévka zdarma)", () => {
  it("jedna polévka za každou zaplacenou kavárnu minus uplatněné", () => {
    expect(availableRewards(0, 0)).toBe(0);
    expect(availableRewards(2, 0)).toBe(2);
    expect(availableRewards(2, 1)).toBe(1);
    expect(availableRewards(1, 3)).toBe(0);
  });
  it("názvy v košíku", () => {
    expect(couponDisplayName({ code: REWARD_CODE })).toBe("Polévka zdarma za doporučení");
    expect(couponDisplayName({ code: "dop-ab23cd" })).toBe("Doporučení DOP-AB23CD");
  });
});

import { evaluateCoupons, type Coupon } from "../coupons";

describe("doporučení – polévka zdarma v košíku", () => {
  const gift: Coupon = {
    code: "dop-ab23cd", discountType: "percent", amount: 100, freeShipping: false, expiresAt: null,
    minimumAmountKc: 1500, maximumAmountKc: null, individualUse: false, productSlugs: [], excludedProductSlugs: [],
    categorySlugs: ["polevky"], excludedCategorySlugs: [], emailRestrictions: [], usageLimit: null, usageLimitPerUser: null, limitUsageToXItems: 1,
  };
  const products: Record<string, { slug: string; category: string }> = {
    dynova: { slug: "dynova-polevka", category: "polevky" },
    lipovy: { slug: "lipovy-sirup", category: "sirupy" },
  };
  const index = { getVariant: (sku: string) => (products[sku] ? { product: products[sku] } : null) } as never;
  const line = (sku: string, quantity: number, unitPriceKc: number) => ({ sku, quantity, unitPriceKc }) as never;
  const run = (coupon: Coupon, lines: never[], subtotalKc: number) =>
    evaluateCoupons([coupon.code], { lines, subtotalKc, index, coupons: new Map([[coupon.code, coupon]]), usage: new Map(), email: "nova@kavarna.cz", now: new Date() });

  it("4 polévky + sirup: jedna polévka zdarma (379 Kč)", () => {
    const r = run(gift, [line("dynova", 4, 379), line("lipovy", 1, 159)], 1675);
    expect(r).toMatchObject({ ok: true, discountKc: 379 });
  });
  it("bez polévky v košíku: výzva vložit polévku", () => {
    const r = run(gift, [line("lipovy", 10, 159)], 1590);
    expect(r).toMatchObject({ ok: false, error: "Vložte do košíku polévku 3 l – jedna bude zdarma." });
  });
  it("pod 1 500 Kč neplatí", () => {
    const r = run(gift, [line("dynova", 2, 379)], 758);
    expect(r.ok).toBe(false);
  });
  it("odměna doporučujícího bez minima", () => {
    const r = run({ ...gift, code: REWARD_CODE, minimumAmountKc: null }, [line("dynova", 1, 379)], 379);
    expect(r).toMatchObject({ ok: true, discountKc: 379 });
  });
  it("blokovaný kód vrátí důvod", () => {
    const r = run({ ...gift, blockedReason: "Vlastní kód nejde." }, [line("dynova", 5, 379)], 1895);
    expect(r).toMatchObject({ ok: false, error: "Vlastní kód nejde." });
  });
});
