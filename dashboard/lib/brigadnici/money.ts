// Brigádníci — výdělek na kartě (čisté funkce, bez I/O).
export type WorkedDay = { day: string; amountKc: number; note: string | null };
export type Payout = { paidOn: string; amountKc: number; note: string | null };
export type Earnings = { todayKc: number | null; weekKc: number; monthKc: number; totalKc: number; paidKc: number; owedKc: number };

/** Pondělí týdne, do kterého patří den (YYYY-MM-DD). */
export function weekStart(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // po = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function earnings(days: WorkedDay[], payouts: Payout[], today: string): Earnings {
  const week = weekStart(today);
  const month = today.slice(0, 7);
  const sum = (list: { amountKc: number }[]) => list.reduce((s, x) => s + x.amountKc, 0);
  const todayRow = days.find((d) => d.day === today);
  const totalKc = sum(days);
  const paidKc = sum(payouts);
  return {
    todayKc: todayRow ? todayRow.amountKc : null,
    weekKc: sum(days.filter((d) => d.day >= week && d.day <= today)),
    monthKc: sum(days.filter((d) => d.day.startsWith(month))),
    totalKc,
    paidKc,
    owedKc: totalKc - paidKc,
  };
}

/** Osobní odkaz: 32 znaků base64url. */
export const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

export function isValidDay(day: string | undefined | null): day is string {
  return !!day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`));
}

// ---- Měsíční výplata (Jarin 30. 11. 2026): během měsíce zálohy na život,
// zbytek za měsíc se vyplácí do 15. dalšího měsíce.
export type PayoutKind = "zaloha" | "vyplata";
export type MonthPayout = { amountKc: number; kind: PayoutKind | string; forMonth: string };
export type MonthSummary = {
  month: string; // YYYY-MM
  earnedKc: number;
  advancesKc: number; // zálohy
  settledKc: number; // výplaty
  toPayKc: number; // výdělek − zálohy − výplaty
  payDay: string; // 15. dalšího měsíce
};

export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}
export function prevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}
export const isValidMonth = (m: string | null | undefined): m is string => !!m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);

/** Souhrn po měsících, nejnovější první; vždy obsahuje i aktuální měsíc. */
export function monthSummaries(days: { day: string; amountKc: number }[], payouts: MonthPayout[], today: string): MonthSummary[] {
  const months = new Set<string>([today.slice(0, 7)]);
  days.forEach((d) => months.add(d.day.slice(0, 7)));
  payouts.forEach((p) => months.add(p.forMonth));
  return [...months]
    .sort()
    .reverse()
    .map((month) => {
      const earnedKc = days.filter((d) => d.day.startsWith(month)).reduce((s, d) => s + d.amountKc, 0);
      const mine = payouts.filter((p) => p.forMonth === month);
      const advancesKc = mine.filter((p) => p.kind !== "vyplata").reduce((s, p) => s + p.amountKc, 0);
      const settledKc = mine.filter((p) => p.kind === "vyplata").reduce((s, p) => s + p.amountKc, 0);
      return { month, earnedKc, advancesKc, settledKc, toPayKc: earnedKc - advancesKc - settledKc, payDay: `${nextMonth(month)}-15` };
    });
}

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1];
