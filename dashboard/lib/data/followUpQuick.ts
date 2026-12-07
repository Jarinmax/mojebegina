// Rychlá volba „Kdy zavolat znovu?“ (Jarin 7. 12. 2026: po „Dovolal/a jsem se“
// musí systém sám nabídnout další kontakt, ne nechat trčet starý termín).
// Čas je v místním čase zařízení (obchodníci volají z ČR).
export type QuickFollowUp = { key: string; label: string; date: string; time: string };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function nextWorkday(d: Date): Date {
  const x = new Date(d);
  while (x.getDay() === 0 || x.getDay() === 6) x.setDate(x.getDate() + 1);
  return x;
}

function inDays(now: Date, days: number, hour: number, minute: number): Date {
  const x = new Date(now);
  x.setDate(x.getDate() + days);
  x.setHours(hour, minute, 0, 0);
  return nextWorkday(x);
}

export function quickFollowUps(now: Date = new Date()): QuickFollowUp[] {
  const hour = new Date(now.getTime() + 60 * 60 * 1000);
  hour.setSeconds(0, 0);
  hour.setMinutes(Math.ceil(hour.getMinutes() / 5) * 5);
  const tomorrow = inDays(now, 1, 9, 30);
  const list: { key: string; label: string; at: Date }[] = [
    { key: "1h", label: "Za hodinu", at: hour },
    { key: "zitra", label: tomorrow.getDate() === now.getDate() + 1 ? "Zítra 9:30" : "Další prac. den 9:30", at: tomorrow },
    { key: "3d", label: "Za 3 dny", at: inDays(now, 3, 9, 30) },
    { key: "7d", label: "Za týden", at: inDays(now, 7, 9, 30) },
    { key: "14d", label: "Za 14 dní", at: inDays(now, 14, 9, 30) },
  ];
  return list.map((q) => ({ key: q.key, label: q.label, date: ymd(q.at), time: hm(q.at) }));
}
