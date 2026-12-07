import { expect, test } from "vitest";
import { buildDraftPrompt, shippingFacts } from "../leadEmailDraftPrompt";

test("doprava na porci je konkrétní (Jarin 7. 12. 2026)", () => {
  const f = shippingFacts();
  expect(f).toContain("267 Kč");
  expect(f).toContain("5 begin 4,45 Kč");
  expect(f).toContain("1 begina 22,25 Kč");
});

test("prompt obsahuje diktát, zákazníka a podpis obchodníka", () => {
  const p = buildDraftPrompt({ contactName: "Marek Slozil", companyName: null, venue: "Kavárna", city: "Jičín", seats: 25, recentNotes: ["Volal zpátky"], dictation: "Staví se u nás v Praze", salesName: "Jaroslav Viner", salesPhone: "+420 774 199 975" });
  expect(p).toContain("Marek Slozil · Kavárna · Jičín · 25 míst");
  expect(p).toContain("Staví se u nás v Praze");
  expect(p).toContain("tel. +420 774 199 975");
});
