// Souhrn surovin návrhu receptu: stejná surovina a jednotka se sečte
// (cibule 200 g + poznámka „přidala jsem 50 g“ zapsaná jako surovina = 250 g).
export type SumLine = { name: string; amount: number; unit: string; times: number };

const key = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function sumIngredients(lines: { kind: string; name: string | null; amount: number | null; unit: string | null }[]): SumLine[] {
  const m = new Map<string, SumLine>();
  for (const l of lines) {
    if (l.kind !== "ingredient" || !l.name || l.amount == null) continue;
    let amount = l.amount;
    let unit = l.unit ?? "g";
    if (unit === "kg") [amount, unit] = [amount * 1000, "g"];
    if (unit === "l") [amount, unit] = [amount * 1000, "ml"];
    const k = `${key(l.name)}|${unit}`;
    const cur = m.get(k);
    if (cur) {
      cur.amount += amount;
      cur.times += 1;
    } else m.set(k, { name: l.name.trim(), amount, unit, times: 1 });
  }
  return [...m.values()];
}

/** Gramy na 1 porci, když známe počet porcí. */
export function perPortion(amount: number, portions: number | null): number | null {
  if (!portions || portions <= 0) return null;
  return Math.round((amount / portions) * 10) / 10;
}

export const fmtAmount = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
