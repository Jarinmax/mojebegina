// Týdenní menu bistra — sdílené (bez serveru): dny týdne, chody, data.
export const COURSES = [
  { key: "polevka", label: "Polévka" },
  { key: "hlavni", label: "Hlavní jídlo" },
  { key: "dezert", label: "Dezert" },
  { key: "jine", label: "Ostatní" },
] as const;
export type Course = (typeof COURSES)[number]["key"];
export const courseLabel = (c: string) => COURSES.find((x) => x.key === c)?.label ?? "Ostatní";
export const isCourse = (c: string): c is Course => COURSES.some((x) => x.key === c);

export const DAY_CODES = ["po", "ut", "st", "ct", "pa", "so", "ne"] as const;
export type DayCode = (typeof DAY_CODES)[number];
const DAY_NAMES = ["Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek", "Sobota", "Neděle"];

const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/** Pondělí týdne, ve kterém je den d. */
export function mondayOf(d: string): string {
  const dow = new Date(`${d}T12:00:00Z`).getUTCDay(); // 0 = neděle
  return addDays(d, dow === 0 ? -6 : 1 - dow);
}
/** Pondělí příštího týdne. */
export const nextMonday = (today: string) => addDays(mondayOf(today), 7);

export function weekDays(weekStart: string): { date: string; code: DayCode; name: string; short: string }[] {
  return DAY_CODES.map((code, i) => {
    const date = addDays(weekStart, i);
    const [, m, dd] = date.split("-").map(Number);
    return { date, code, name: DAY_NAMES[i], short: `${dd}. ${m}.` };
  });
}
export const dateForCode = (weekStart: string, code: DayCode) => addDays(weekStart, DAY_CODES.indexOf(code));

export function weekLabel(weekStart: string): string {
  const [, m1, d1] = weekStart.split("-").map(Number);
  const [, m2, d2] = addDays(weekStart, 6).split("-").map(Number);
  return m1 === m2 ? `${d1}.–${d2}. ${m2}.` : `${d1}. ${m1}. – ${d2}. ${m2}.`;
}

export const MENU_TITLE_PREFIX = "🍽 Menu na týden";
