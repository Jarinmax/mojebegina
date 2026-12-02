// Karta brigádníka ve stylu „Mise dne“ (Jarin 2. 12. 2026) — stejná pravidla
// jako Jarinovy mise: 10 bodů za úkol, +50 za celý den, série = dny po sobě,
// kdy byly hotové všechny úkoly.
export type DayCount = { day: string; total: number; done: number };

export function points(done: number, total: number): number {
  return done * 10 + (total > 0 && done === total ? 50 : 0);
}

const prevDay = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
};

/** Série: dny s úkoly, kdy bylo všechno hotové. Dny bez úkolů (volno) sérii nepřeruší.
 *  Dnešek se započítá jen hotový; nedokončený dnešek sérii nepřeruší. */
export function streakDays(rows: DayCount[], today: string): number {
  const by = new Map(rows.filter((r) => r.total > 0).map((r) => [r.day, r]));
  const worked = [...by.keys()].filter((d) => d <= today).sort().reverse();
  let n = 0;
  for (const d of worked) {
    const r = by.get(d)!;
    if (r.done === r.total) n++;
    else if (d === today) continue;
    else break;
  }
  return n;
}

export function daysLabel(n: number): string {
  return n === 1 ? "1 den" : n >= 2 && n <= 4 ? `${n} dny` : `${n} dní`;
}

export function shiftDay(d: string, n: number): string {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
export { prevDay };

export type TaskKind = "vyroba" | "recept" | "menu" | "expedice" | "foto" | "ostatni";
/** Barva/druh úkolu podle názvu (jako kategorie v Misích). */
export function taskKind(t: { title: string; photoRequired: boolean; productionRunId?: string | null }): TaskKind {
  const s = t.title.toLowerCase();
  if (t.title.startsWith("📝 Nový recept:")) return "recept";
  if (t.title.startsWith("🍽 Menu na týden")) return "menu";
  if (t.productionRunId || /^\W*výroba\b|uvařit|navařit|stáčet|stočit/.test(s)) return "vyroba";
  if (/expedi|vyexpedovat|zabalit|odeslat|zásilk|coolbal/.test(s)) return "expedice";
  if (t.photoRequired) return "foto";
  return "ostatni";
}
