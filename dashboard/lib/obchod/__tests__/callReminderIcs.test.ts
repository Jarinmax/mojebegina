import { expect, test } from "vitest";
import { callReminderIcs } from "../callReminderIcs";

test("připomínka za 5 minut s upozorněním a číslem (Jarin 7. 12. 2026)", () => {
  const ics = callReminderIcs({ leadId: "x", name: "Marek Složil", phone: "+420 737 902 820", cardUrl: "https://moje.begina.cz/rizeni-firmy/obchod/leady/x", now: new Date("2026-12-07T14:00:00Z"), minutes: 5 });
  expect(ics).toContain("DTSTART:20261207T140500Z");
  expect(ics).toContain("SUMMARY:📞 Zavolej znovu: Marek Složil");
  expect(ics).toContain("TRIGGER:PT0M");
  expect(ics).toContain("Telefon: +420 737 902 820");
});
