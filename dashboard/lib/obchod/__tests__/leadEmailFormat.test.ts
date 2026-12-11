import { describe, expect, it } from "vitest";
import { normalizeGreeting, applyGreeting, hasBareGreeting, leadEmailHtml, leadEmailText, normalizeSignoff, splitSignature } from "../leadEmailFormat";

const BODY = "Dobrý den,\n\nděkuji za hovor.\n\nS pozdravem\nJaroslav Blahout\ntel. +420 724 223 594\nBegina · begina.cz · info@begina.cz";

describe("leadEmailFormat (Lucie 11. 12. 2026)", () => {
  it("pozná holé Dobrý den", () => {
    expect(hasBareGreeting(BODY)).toBe(true);
    expect(hasBareGreeting("Dobrý den, pane Golanove,\n\nx")).toBe(false);
  });
  it("doplní oslovení", () => {
    expect(applyGreeting(BODY, "Dobrý den, pane Golanove,").split("\n")[0]).toBe("Dobrý den, pane Golanove,");
  });
  it("podpis: pozdrav, tučné jméno, šedé kontakty, mezera nad", () => {
    const b = normalizeSignoff(BODY);
    const s = splitSignature(b);
    expect(s.closing).toBe("S přátelským pozdravem");
    expect(s.name).toBe("Jaroslav Blahout");
    expect(s.contacts).toHaveLength(2);
    const html = leadEmailHtml(b);
    expect(html).toContain("margin:42px 0 0");
    expect(html).toContain("<strong>Jaroslav Blahout</strong>");
    expect(html).toContain("color:#666666");
    expect(leadEmailText(b)).toContain("hovor.\n\n\nS přátelským pozdravem");
  });
  it("doplní čárky v oslovení", () => {
    expect(normalizeGreeting("Dobrý den paní Křiváčková,\n\nx")).toBe("Dobrý den, paní Křiváčková,\n\nx");
    expect(normalizeGreeting("Dobrý den pane Nováku\n\nx")).toBe("Dobrý den, pane Nováku,\n\nx");
    expect(normalizeGreeting("Dobrý den, paní Jandová,\nx")).toBe("Dobrý den, paní Jandová,\nx");
  });
});
