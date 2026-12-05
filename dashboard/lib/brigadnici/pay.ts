// Odměna za kusy (Lucie + Jarin 5. 12. 2026): Jirka Blahout 40 Kč za hotovou beginu 3 l
// a 7 Kč za hotový sáček 500 ml (Lucie „ano“ 5. 12. 18:26). Žádná denní sazba.
export const beginyWord = (n: number) => (n === 1 ? "begina" : n >= 2 && n <= 4 ? "beginy" : "begin");
export const sackyWord = (n: number) => (n === 1 ? "sáček" : n >= 2 && n <= 4 ? "sáčky" : "sáčků");

export function piecePay(
  counts: { beginy: number; sacky: number },
  rates: { perBeginaKc: number; perSacekKc: number | null },
  extra?: string | null
): { amountKc: number; note: string } {
  const parts: string[] = [];
  let amountKc = 0;
  if (counts.beginy > 0) {
    parts.push(`${counts.beginy} ${beginyWord(counts.beginy)} × ${rates.perBeginaKc} Kč`);
    amountKc += counts.beginy * rates.perBeginaKc;
  }
  if (counts.sacky > 0 && rates.perSacekKc) {
    parts.push(`${counts.sacky} ${sackyWord(counts.sacky)} 500 ml × ${rates.perSacekKc} Kč`);
    amountKc += counts.sacky * rates.perSacekKc;
  }
  const e = extra?.trim();
  return { amountKc, note: `${parts.join(" + ")}${e ? ` – ${e}` : ""}` };
}

/** Počty z uložené poznámky (pro předvyplnění formuláře při opravě). */
export function countsFromNote(note: string | null | undefined): { beginy: number; sacky: number } | null {
  if (!note) return null;
  const b = note.match(/(\d+) begin[a-z]* ×/);
  const s = note.match(/(\d+) sáč[a-zů]* 500 ml ×/);
  if (!b && !s) return null;
  return { beginy: b ? Number(b[1]) : 0, sacky: s ? Number(s[1]) : 0 };
}
