// Upozornění z Misí na zamčený telefon (Lucie 5. 12. 2026) – čistá logika bez DB.
// Úkol s časem na začátku („10:40, 15 minut…“, „cca 11:00“) dostane upozornění
// 10 minut předem a v ten čas. „do 12:00“ je termín, ne schůzka – bez upozornění.
export type MiseTask = { id?: string; text?: string; time?: string; steps?: string[]; blok?: boolean; zaba?: boolean };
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
    if (!t.id || done[t.id] || t.blok) continue; // hodinové bloky mají jedno společné pípnutí (dueBlocks)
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

// Hodinové bloky (Jarin + Lucie 6. 12. 2026): krátké úkoly se stejným časem a blok: true
// = JEDNO pípnutí v ten čas („3 krátké úkoly“). Blok jde jednou odložit o 30 min
// (snooze[klíč] = nový čas) – pak pípne v novém čase.
export type DueBlock = { logId: string; title: string; body: string };

export function blockKey(time: string | undefined): string | null {
  const s = parseStartMinutes(time);
  if (s === null) return null;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function dueBlocks(
  tasks: MiseTask[],
  done: Record<string, unknown>,
  nowMin: number,
  snooze: Record<string, string> = {},
  windowMin = 5,
): DueBlock[] {
  const groups = new Map<string, MiseTask[]>();
  for (const t of tasks) {
    if (!t.id || !t.blok || done[t.id]) continue;
    const key = blockKey(t.time);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const out: DueBlock[] = [];
  for (const [key, list] of groups) {
    const eff = snooze[key] ?? key;
    const at = parseStartMinutes(eff);
    if (at === null || nowMin < at || nowMin >= at + windowMin) continue;
    const n = list.length;
    const word = n === 1 ? "krátký úkol" : n < 5 ? "krátké úkoly" : "krátkých úkolů";
    out.push({
      logId: `blok-${key}-${eff}`,
      title: `⏰ Blok ${eff}: ${n} ${word} (cca ${n * 5} min)`,
      body: list.map((t) => (t.text ?? "Úkol").slice(0, 60)).join(" · ").slice(0, 180),
    });
  }
  return out;
}
