// Čistá kontrola e-mailu z karty leadu (testovatelné bez DB).
import { BARE_GREETING_ERROR, hasBareGreeting } from "./leadEmailFormat";

export function validateLeadEmail(input: { subject: unknown; body: unknown }):
  | { ok: true; subject: string; body: string }
  | { ok: false; error: string } {
  const subject = typeof input.subject === "string" ? input.subject.replace(/[\r\n]+/g, " ").trim() : "";
  const body = typeof input.body === "string" ? input.body.replace(/\r\n/g, "\n").trim() : "";
  if (!subject) return { ok: false, error: "Doplň předmět e-mailu." };
  if (subject.length > 200) return { ok: false, error: "Předmět je moc dlouhý (max. 200 znaků)." };
  if (!body) return { ok: false, error: "Text e-mailu je prázdný." };
  if (body.length > 6000) return { ok: false, error: "Text e-mailu je moc dlouhý (max. 6000 znaků)." };
  // Lucie 11. 12. 2026: žádné holé „Dobrý den,“ — oslovení jménem.
  if (hasBareGreeting(body)) return { ok: false, error: BARE_GREETING_ERROR };
  // Pravidlo Lucie 2. 12. 2026: žádný pracovní e-mail bez telefonu v podpisu.
  if (!/(\+?420[\s\d]{9,}|\b\d{3}\s?\d{3}\s?\d{3}\b)/.test(body)) {
    return { ok: false, error: "V podpisu chybí telefon — doplň ho, ať se ti klient může ozvat." };
  }
  return { ok: true, subject, body };
}
