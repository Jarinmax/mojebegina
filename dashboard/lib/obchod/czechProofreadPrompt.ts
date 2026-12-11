// Oprava češtiny před odesláním e-mailu zákazníkovi (Lucie 11. 12. 2026: „by jsme“,
// „10 února“, chybějící čárky). Pro kohokoliv, kdo posílá z karty leadu (Jarda i Jarin).
// Čistá logika (vitest) — volání AI je v czechProofread.ts.
export function buildProofreadPrompt(text: string): string {
  return `Jsi korektor češtiny. Oprav v e-mailu JEN pravopis, gramatiku, interpunkci (čárky), velká písmena a překlepy. Typické chyby: „by jsme“ → „bychom“, „10 února“ → „10. února“, chybějící čárky před „že“, „tak“, „který“, „protože“. Oslovení piš „Dobrý den, pane/paní …,“.

NEMĚŇ obsah, význam, fakta, čísla, data, časy, ceny, odkazy, jména, pořadí ani strukturu (řádky, odrážky „- “, nadpisy, prázdné řádky). Nepřidávej nové věty a nic nevynechávej. Podpis (od řádku s pozdravem dolů) nech přesně, jak je. Když je text bez chyb, vrať ho beze změny.

TEXT:
${text}`;
}

/** Normalizace pro porovnání (bílé znaky na koncích řádků). */
export function sameText(a: string, b: string): boolean {
  const n = (s: string) => s.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();
  return n(a) === n(b);
}

/** Pojistka: oprava nesmí změnit odkazy ani čísla (jinak ji zahodíme). */
export function safeCorrection(original: string, corrected: string): boolean {
  const urls = (s: string) => (s.match(/https?:\/\/[^\s]+/g) ?? []).map((u) => u.replace(/[.,)]+$/, "")).sort().join("|");
  const digits = (s: string) => (s.match(/\d+/g) ?? []).join("|");
  if (urls(original) !== urls(corrected)) return false;
  if (digits(original) !== digits(corrected)) return false;
  const ratio = corrected.length / Math.max(1, original.length);
  return ratio > 0.85 && ratio < 1.2;
}
