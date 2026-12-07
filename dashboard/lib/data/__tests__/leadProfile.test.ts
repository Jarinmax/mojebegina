import { describe, expect, it } from "vitest";
import { missingProfileQuestions, profileSummaryParts, validateProfileInput } from "../leadProfile";
import { quickFollowUps } from "../followUpQuick";

const empty = { venueType: null, seats: null, kitchen: null, soupNow: null, soupSupplier: null };

describe("profil podniku (Jarin 7. 12. 2026)", () => {
  it("prázdný lead → 4 otázky", () => {
    expect(missingProfileQuestions(empty).map((q) => q.key)).toEqual(["venueType", "seats", "kitchen", "soupNow"]);
  });
  it("„Jiné“ z importu se bere jako neznámé", () => {
    expect(missingProfileQuestions({ ...empty, venueType: "jine" })[0].key).toBe("venueType");
  });
  it("soukromá osoba → jen typ, nic dalšího", () => {
    expect(missingProfileQuestions({ ...empty, venueType: "soukroma_osoba" })).toEqual([]);
  });
  it("vyplněný profil → bez otázek a souhrn", () => {
    const p = { venueType: "kavarna", seats: 50, kitchen: "vlastni", soupNow: "kupuji", soupSupplier: "Bidfood" };
    expect(missingProfileQuestions(p)).toEqual([]);
    expect(profileSummaryParts(p, "Kavárna").join(" · ")).toBe("Kavárna · 50 míst · vlastní kuchyň · polévku kupují (Bidfood)");
  });
  it("validace", () => {
    expect(validateProfileInput({ seats: "40" })).toEqual({ ok: true, value: { seats: 40 } });
    expect(validateProfileInput({ seats: "-2" }).ok).toBe(false);
    expect(validateProfileInput({ venueType: "hospoda" }).ok).toBe(true);
    expect(validateProfileInput({ venueType: "xxx" }).ok).toBe(false);
    expect(validateProfileInput({}).ok).toBe(false);
  });
});

describe("rychlá volba dalšího kontaktu", () => {
  it("pátek odpoledne → zítra = pondělí 9:30, za hodinu dnes", () => {
    const q = quickFollowUps(new Date(2026, 11, 4, 14, 2));
    expect(q[0]).toMatchObject({ key: "1h", date: "2026-12-04", time: "15:05" });
    expect(q[1]).toMatchObject({ date: "2026-12-07", time: "09:30" });
    expect(q.every((x) => x.date >= "2026-12-04")).toBe(true);
  });
});
