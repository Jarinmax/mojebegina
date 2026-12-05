// Upozornění z Misí na zamčený telefon (Lucie 5. 12. 2026) – čistá logika bez DB.
// Úkol s časem na začátku („10:40, 15 minut…“, „cca 11:00“) dostane upozornění
// 10 minut předem a v ten čas. „do 12:00“ je termín, ne schůzka – bez upozornění.
export type MiseTask = { id?: string; text?: string; time?: string; steps?: string[] };
export type DueReminder = { taskId: string; kind: "pred10" | "ted"; title: string; body: string };

export function parseStartMinutes(time: string | undefined): number | null {
  if (!time) return null;
  const m = /^\s*(?:cca\s*)?(\d{1,2})[:.](\d{2})(?!\d)/i.exec(time);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Kterým úkolům má teď (minuta dne v Praze) odejít upozornění. Okno = délka kroku cronu. */
export function dueReminders(tasks: MiseTask[], done: Record<string, unknown>, nowMin: number, windowMin = 5): DueReminder[] {
  const out: DueReminder[] = [];
  for (const t of tasks) {
    if (!t.id || done[t.id]) continue;
    const start = parseStartMinutes(t.time);
    if (start === null) continue;
    const text = (t.text ?? "Úkol").slice(0, 110);
    const firstStep = (t.steps ?? []).find((_, i) => !done[`${t.id}::${i}`]) ?? "";
    const pred = start - 10;
    if (nowMin >= pred && nowMin < pred + windowMin) {
      out.push({ taskId: t.id, kind: "pred10", title: `⏰ Za 10 minut: ${text}`, body: firstStep.slice(0, 140) });
    }
    if (nowMin >= start && nowMin < start + windowMin) {
      out.push({ taskId: t.id, kind: "ted", title: `🔔 Teď: ${text}`, body: firstStep.slice(0, 140) });
    }
  }
  return out;
}

/** Den (RRRR-MM-DD) a minuta dne v Europe/Prague. */
export function pragueNow(d: Date): { day: string; minute: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  const hour = Number(parts.hour) % 24;
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: hour * 60 + Number(parts.minute) };
}
