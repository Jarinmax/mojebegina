import { expect, test } from "vitest";
import { buildProofreadPrompt, safeCorrection, sameText } from "../czechProofreadPrompt";

test("oprava češtiny – pojistky (Lucie 11. 12. 2026)", () => {
  const o = "Jelikož jste z Prahy tak je i možnost že by jsme se zastavili. Volám 10 února ve 14:00 https://begina.cz/pro-kavarny";
  const c = "Jelikož jste z Prahy, je i možnost, že bychom se zastavili. Volám 10. února ve 14:00 https://begina.cz/pro-kavarny";
  expect(safeCorrection(o, c)).toBe(true);
  expect(safeCorrection(o, c.replace("14:00", "15:00"))).toBe(false);
  expect(safeCorrection(o, c.replace("pro-kavarny", "x"))).toBe(false);
  expect(sameText("a  \nb", "a\nb")).toBe(true);
  expect(buildProofreadPrompt("x")).toContain("NEMĚŇ obsah");
});
