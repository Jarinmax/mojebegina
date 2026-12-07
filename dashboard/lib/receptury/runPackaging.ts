// Balení ve výrobě (Lucie 7. 12. 2026): „Když budu zadávat do výroby sirup,
// potřebuju udělat třeba 5 begin, 2 ochutnávkové kapsičky 108 ml a pak
// půllitrové kapsičky – ať Jirka ví, co do čeho dělat.“ Čistá logika bez
// databáze: nabídka balení podle kategorie, celkový objem, popisky a násobek
// surovin. Várka bez balení (starší) = jen beginy podle batchCount.

export type PackLine = { volumeMl: number; count: number };
export type PackOption = { volumeMl: number; field: string; label: string; short: (n: number) => string };

const plural = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);

export const BEGINA: PackOption = { volumeMl: 3000, field: "beginy", label: "begin 3 l", short: (n) => `${n} ${plural(n, "begina", "beginy", "begin")} 3 l` };
export const SACEK_500: PackOption = { volumeMl: 500, field: "sacky500", label: "sáčků 500 ml", short: (n) => `${n} ${plural(n, "sáček", "sáčky", "sáčků")} 500 ml` };
export const OCHUTNAVKA_108: PackOption = { volumeMl: 108, field: "ochutnavky108", label: "ochutnávek 108 ml", short: (n) => `${n} ${plural(n, "ochutnávková kapsička", "ochutnávkové kapsičky", "ochutnávkových kapsiček")} 108 ml` };

const ALL = [BEGINA, SACEK_500, OCHUTNAVKA_108];

/** Která balení nabídnout: sirupy mají i sáčky a ochutnávky, ostatní jen beginy. */
export function packOptionsFor(category: string): PackOption[] {
  return category === "sirupy" ? [BEGINA, SACEK_500, OCHUTNAVKA_108] : [BEGINA];
}

/** Z formuláře → řádky balení (jen nenulové, max. 200 ks od každého). */
export function readPackaging(category: string, get: (field: string) => string): PackLine[] {
  const lines: PackLine[] = [];
  for (const o of packOptionsFor(category)) {
    const n = Math.floor(Number(String(get(o.field) ?? "").replace(",", ".")));
    if (Number.isFinite(n) && n > 0) lines.push({ volumeMl: o.volumeMl, count: Math.min(n, 200) });
  }
  return lines;
}

export const packTotalMl = (lines: PackLine[]) => lines.reduce((s, l) => s + l.volumeMl * l.count, 0);

/** Celé várky pro databázi (1–100): kolikrát recept, zaokrouhleno nahoru. */
export function batchCountFor(totalMl: number, batchMl: number): number {
  if (batchMl <= 0) return 1;
  return Math.min(100, Math.max(1, Math.ceil(totalMl / batchMl)));
}

/** „5 begin 3 l + 4 sáčky 500 ml + 2 ochutnávkové kapsičky 108 ml“. */
export function packLabel(lines: PackLine[]): string {
  return lines
    .map((l) => (ALL.find((o) => o.volumeMl === l.volumeMl)?.short(l.count) ?? `${l.count} × ${l.volumeMl} ml`))
    .join(" + ");
}

export const litres = (ml: number) => `${(Math.round(ml / 10) / 100).toLocaleString("cs-CZ")} l`;

type RunLike = { batchCount: number; batchMl: number; packaging?: PackLine[] | null; totalMl?: number | null };

/** Násobek receptu pro suroviny: přesně podle objemu balení, jinak počet begin. */
export function runFactor(run: RunLike): number {
  if (run.packaging?.length && run.totalMl && run.batchMl > 0) return run.totalMl / run.batchMl;
  return run.batchCount;
}

export const runMl = (run: RunLike) => (run.packaging?.length && run.totalMl ? run.totalMl : run.batchMl * run.batchCount);

/** Hotové kusy podle balení (pro výplatu brigádníka): beginy a sáčky 500 ml. */
export function runPieces(run: RunLike): { beginy: number; sacky500: number; ochutnavky: number } {
  if (!run.packaging?.length) return { beginy: run.batchCount, sacky500: 0, ochutnavky: 0 };
  const n = (v: number) => run.packaging!.filter((l) => l.volumeMl === v).reduce((s, l) => s + l.count, 0);
  return { beginy: n(3000), sacky500: n(500), ochutnavky: n(108) };
}

/** Řádky šarže: ochutnávka 108 ml se ve skladu vede jako „100 ml (ochutnávka)“ (tak ji znají objednávky). */
export function batchLinesFor(lines: PackLine[]): { volumeMl: 3000 | 500 | 100; quantity: number }[] {
  const out = new Map<3000 | 500 | 100, number>();
  for (const l of lines) {
    const v = l.volumeMl === 3000 ? 3000 : l.volumeMl === 500 ? 500 : l.volumeMl === 108 ? 100 : null;
    if (v) out.set(v, (out.get(v) ?? 0) + l.count);
  }
  return [...out].map(([volumeMl, quantity]) => ({ volumeMl, quantity }));
}
