// Jarin 7. 12. 2026: po „Uložit“ u předání musí být vidět, co se stalo s fakturou —
// když už odešla dřív, znovu se neposílá a stránka to musí říct.

export type HandoverInvoiceInfo = { number: string; sentAt: Date | null } | null;

function shortDate(d: Date): string {
  const p = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric" }).formatToParts(d);
  const day = p.find((x) => x.type === "day")?.value ?? "";
  const month = p.find((x) => x.type === "month")?.value ?? "";
  return `${day}. ${month}.`;
}

/** Text po uložení předání. startedAt = kdy uživatel klikl (co odešlo potom, odešlo teď). */
export function handoverInvoiceMessage(info: HandoverInvoiceInfo, startedAt: Date): string {
  if (!info) return "Uloženo.";
  if (!info.sentAt) return `Uloženo. Faktura ${info.number} je vystavená, ale zákazníkovi zatím neodešla.`;
  if (info.sentAt.getTime() >= startedAt.getTime() - 5000) return `Uloženo. Faktura ${info.number} právě odešla zákazníkovi (kopie na info@begina.cz).`;
  return `Uloženo. Faktura ${info.number} už byla zákazníkovi odeslána ${shortDate(info.sentAt)} – znovu se neposílá.`;
}
