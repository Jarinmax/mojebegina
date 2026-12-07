// Jarin 7. 12. 2026: „Zkus to znovu za 5 minut“ musí telefon opravdu připomenout.
// Kalendářová událost (.ics) s upozorněním v čase hovoru — iPhone/iPad ji po klepnutí
// nabídne přidat do kalendáře a za N minut zazvoní. Čistá funkce, testovaná vitestem.

function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function callReminderIcs(input: { leadId: string; name: string; phone: string | null; cardUrl: string; now: Date; minutes: number }): string {
  const start = new Date(input.now.getTime() + input.minutes * 60_000);
  const end = new Date(start.getTime() + 5 * 60_000);
  const title = `📞 Zavolej znovu: ${input.name}`;
  const desc = [input.phone ? `Telefon: ${input.phone}` : null, `Karta: ${input.cardUrl}`].filter(Boolean).join("\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Begina//MojeBegina//CS",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.leadId}-${start.getTime()}@moje.begina.cz`,
    `DTSTAMP:${icsDate(input.now)}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(desc)}`,
    ...(input.phone ? [`LOCATION:${esc(input.phone)}`] : []),
    `URL:${input.cardUrl}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(title)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
