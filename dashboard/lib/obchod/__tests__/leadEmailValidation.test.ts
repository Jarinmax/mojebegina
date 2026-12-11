import { describe, expect, it } from "vitest";
import { validateLeadEmail } from "../leadEmailValidation";

describe("validateLeadEmail", () => {
  it("projde s telefonem v podpisu", () => {
    const r = validateLeadEmail({ subject: "Begina – děkuji", body: "Dobrý den, pane Nováku,\n\nS pozdravem\nJaroslav\ntel. +420 774 199 975" });
    expect(r.ok).toBe(true);
  });
  it("bez telefonu neprojde", () => {
    const r = validateLeadEmail({ subject: "x", body: "Dobrý den, S pozdravem Jaroslav" });
    expect(r.ok).toBe(false);
  });
  it("holé Dobrý den neprojde (Lucie 11. 12. 2026)", () => {
    expect(validateLeadEmail({ subject: "x", body: "Dobrý den,\n\nS pozdravem\nJarda\ntel. +420 724 223 594" }).ok).toBe(false);
  });
  it("prázdný předmět neprojde", () => {
    expect(validateLeadEmail({ subject: " ", body: "tel. 774 199 975" }).ok).toBe(false);
  });
});
