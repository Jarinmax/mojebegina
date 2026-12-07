// Security Phase 16 (Obchod/CRM 1.0) — čistá validace, bez "server-only",
// stejný princip jako orderValidation.ts: testovatelná bez databáze,
// kontrola a dotaz se skládají až v leads.ts.
import { parseFollowUpInput } from "./pragueTime";
import { formatPragueDate } from "./callActivityValidation";

export const LEAD_STAGES = [
  "new",
  "contacted",
  "interested",
  "sample_offer",
  "negotiating",
  "converted",
  "callback_later",
  "not_interested",
  // Jarin 26. 11. 2026: po 4 marných pokusech (den 1/3/10/20) lead přejde
  // do fáze „Nedovoláno“ (DB hodnota newsletter) — už se nevolá; e-maily jen se souhlasem.
  "newsletter",
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_SOURCES = [
  "existing_database",
  "bistro",
  "eshop",
  "akce",
  "doporuceni",
  "inbound",
  "vlastni_akvizice",
  "meta",
  // formulář „Chci ochutnávku do provozu“ na begina.cz/pro-kavarny (18. 11. 2026)
  "web_kavarny",
  // stejný formulář na úvodní stránce (20. 11. 2026)
  "web_uvod",
  "web_ochutnavka",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

// Jarin 7. 12. 2026: víc typů podniků (hospoda, benzínka…) – nic neubráno.
export const VENUE_TYPES = [
  "kavarna",
  "bistro",
  "restaurace",
  "hospoda",
  "hotel",
  "cukrarna",
  "pekarna",
  "benzinka",
  "jidelna",
  "soukroma_osoba",
  "jine",
] as const;
export type VenueType = (typeof VENUE_TYPES)[number];

// Security Phase 16.1 — companyName je nullable (viz schema.ts), takže lead
// potřebuje jednotné pravidlo, jak se identifikuje v UI, dokud Jarda
// nezjistí a nedoplní skutečný název firmy/provozovny. Priorita schválená
// explicitně: companyName → contactName → e-mail → telefon.
export function leadDisplayName(input: {
  companyName: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
}): string {
  return input.companyName ?? input.contactName ?? input.contactEmail ?? input.contactPhone ?? "Neznámý kontakt";
}

// Aktivní fáze pipeline — pro dlaždice kokpitu (Rozjednané, K vyřízení…).
// "converted" (proběhlá konverze) a vedlejší stavy (callback_later,
// not_interested) do "aktivní pipeline" nepatří — konvertovaný lead žije
// dál přes organizations/orders, ne skrz leads.stage.
export const ACTIVE_LEAD_STAGES: LeadStage[] = [
  "new",
  "contacted",
  "interested",
  "sample_offer",
  "negotiating",
  "callback_later",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export type CreateLeadInput = {
  companyName: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  city: string;
  address: string;
  venueType: string;
  ico: string;
  source: string;
};

export type ValidatedCreateLeadInput = {
  companyName: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  city: string | null;
  address: string | null;
  venueType: VenueType | null;
  ico: string | null;
  source: LeadSource;
};

// Security Phase 16.1 — companyName už není povinný (viz schema.ts komentář
// u `leads`): reálná historická data ho většinou nemají. Vynucuje se jen,
// aby lead měl ALESPOŇ JEDEN identifikující údaj — jinak by šlo založit
// úplně prázdný, nedohledatelný záznam. Priorita zobrazení pak řeší
// leadLabels.ts:leadDisplayName.
export function validateCreateLeadInput(
  input: CreateLeadInput
): { ok: true; value: ValidatedCreateLeadInput } | { ok: false; error: string } {
  const companyName = trimOrNull(input.companyName);
  const contactName = trimOrNull(input.contactName);
  const contactPhone = trimOrNull(input.contactPhone);

  const contactEmail = trimOrNull(input.contactEmail);
  if (contactEmail && !EMAIL_RE.test(contactEmail)) {
    return { ok: false, error: "Zadejte platný e-mail, nebo pole nechte prázdné." };
  }

  if (!companyName && !contactName && !contactPhone && !contactEmail) {
    return {
      ok: false,
      error: "Vyplňte alespoň jeden identifikující údaj (firma, kontaktní osoba, telefon nebo e-mail).",
    };
  }

  const venueTypeRaw = trimOrNull(input.venueType);
  if (venueTypeRaw && !VENUE_TYPES.includes(venueTypeRaw as VenueType)) {
    return { ok: false, error: "Neplatný typ provozu." };
  }

  const source = input.source.trim();
  if (!LEAD_SOURCES.includes(source as LeadSource)) {
    return { ok: false, error: "Neplatný zdroj leadu." };
  }

  const icoRaw = trimOrNull(input.ico);
  if (icoRaw && !/^\d{1,8}$/.test(icoRaw)) {
    return { ok: false, error: "IČO smí obsahovat jen číslice (max. 8 znaků)." };
  }

  return {
    ok: true,
    value: {
      companyName,
      contactName,
      contactPhone,
      contactEmail,
      city: trimOrNull(input.city),
      address: trimOrNull(input.address),
      venueType: (venueTypeRaw as VenueType) ?? null,
      ico: icoRaw,
      source: source as LeadSource,
    },
  };
}

// Security Phase 16.1 — doplnění názvu firmy/provozovny poté, co ho Jarda
// zjistí při hovoru (viz schema.ts komentář). Na rozdíl od
// validateCreateLeadInput tady prázdná hodnota znamená "zase to smaž zpátky
// na neznámé" — povolené, žádná ochrana proti smazání jediného
// identifikátoru (lead má pořád contactName/telefon/e-mail, jinak by
// nemohl vůbec vzniknout).
export function validateCompanyNameInput(
  raw: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = raw.trim();
  if (value.length > 200) {
    return { ok: false, error: "Název je příliš dlouhý (max. 200 znaků)." };
  }
  return { ok: true, value: value === "" ? null : value };
}

// Jarin 22. 11. 2026: firma u leadu (název, IČO, sídlo) — obchodník ji
// doplní v detailu leadu (s předvyplněním z ARES), převod na zákazníka ji
// pak převezme. Prázdné pole = smazat (null).
export type LeadCompanyDetailsInput = { companyName: string; ico: string; address: string };
export type LeadCompanyDetails = { companyName: string | null; ico: string | null; address: string | null };

export function validateLeadCompanyDetailsInput(
  raw: LeadCompanyDetailsInput
): { ok: true; value: LeadCompanyDetails } | { ok: false; error: string } {
  const name = validateCompanyNameInput(raw.companyName);
  if (!name.ok) return name;
  const ico = raw.ico.replace(/\s/g, "");
  if (ico !== "" && !/^\d{8}$/.test(ico)) {
    return { ok: false, error: "IČO musí mít přesně 8 číslic (nebo nechte prázdné)." };
  }
  const address = raw.address.trim();
  if (address.length > 300) {
    return { ok: false, error: "Adresa je příliš dlouhá (max. 300 znaků)." };
  }
  return { ok: true, value: { companyName: name.value, ico: ico || null, address: address || null } };
}

export function validateStageInput(
  rawStage: string
): { ok: true; value: LeadStage } | { ok: false; error: string } {
  const stage = rawStage.trim();
  if (!LEAD_STAGES.includes(stage as LeadStage)) {
    return { ok: false, error: "Neplatný obchodní stav." };
  }
  return { ok: true, value: stage as LeadStage };
}

export type CallLogInput = {
  note: string;
  nextStage: string;
  nextFollowUpAtDate: string;
  nextFollowUpAtTime: string;
  nextStepNote: string;
  /** „Dovolal/a jsem se“ — u kontaktu bez vlastníka ho přiřadí volajícímu (leadClaim.ts). */
  reached?: boolean;
  /** „Odkud nás zná“ (heardFrom.ts) — povinnost řeší logCallOutcome podle stavu leadu. */
  heardFrom?: string;
  heardFromDetail?: string;
};

export type ValidatedCallLogInput = {
  note: string | null;
  nextStage: LeadStage | null;
  nextFollowUpAt: Date | null;
  nextStepNote: string | null;
};

// Rychlý zápis výsledku hovoru — jediný formulář, co Jarda vyplní po
// telefonátu. Všechna pole jsou nepovinná (může jen posunout fázi bez
// poznámky, nebo jen napsat poznámku beze změny fáze), aby zápis šel
// opravdu za pár vteřin.
export function validateCallLogInput(
  input: CallLogInput
): { ok: true; value: ValidatedCallLogInput } | { ok: false; error: string } {
  const note = trimOrNull(input.note);
  if (note && note.length > 2000) {
    return { ok: false, error: "Poznámka je příliš dlouhá (max. 2000 znaků)." };
  }

  const nextStageRaw = trimOrNull(input.nextStage);
  let nextStage: LeadStage | null = null;
  if (nextStageRaw) {
    const validated = validateStageInput(nextStageRaw);
    if (!validated.ok) {
      return validated;
    }
    nextStage = validated.value;
  }

  // Security Phase 20 (Google Kalendář 1.0) + Etapa 0 — jednotné pravidlo
  // termínu (pragueTime.ts:parseFollowUpInput): prázdné = beze změny, jen
  // datum = 09:00 Europe/Prague, jen čas = chyba.
  const followUp = parseFollowUpInput(input.nextFollowUpAtDate, input.nextFollowUpAtTime);
  if (!followUp.ok) {
    return { ok: false, error: followUp.error };
  }
  const nextFollowUpAt = followUp.value;

  const nextStepNote = trimOrNull(input.nextStepNote);
  if (nextStepNote && nextStepNote.length > 500) {
    return { ok: false, error: "Popis dalšího kroku je příliš dlouhý (max. 500 znaků)." };
  }

  // UX past nahlášená na reálném testu (Josef Huňáček): React po úspěšném
  // submitu formulář vyprázdní (vestavěné chování <form action>), takže
  // opakované klepnutí na "Uložit zápis" bez nového vyplnění odešle úplně
  // prázdný zápis. To samo o sobě nemaže dřívější uložená data (viz
  // logCallOutcome — prázdné pole se nikdy nepřepisuje na NULL), ale jde o
  // zbytečný zápis "call_logged" bez jakéhokoliv obsahu. Odmítnout dřív, než
  // se cokoliv uloží.
  if (!note && !nextStage && !nextFollowUpAt && !nextStepNote && !input.reached && !(input.heardFrom ?? "").trim()) {
    return { ok: false, error: "Zápis je prázdný — vyplňte alespoň jedno pole (poznámku, fázi, další kontakt nebo další krok)." };
  }

  return { ok: true, value: { note, nextStage, nextFollowUpAt, nextStepNote } };
}

// Počítáno, ne uložené — stejný princip jako isPaymentOverdue
// (orderValidation.ts). Follow-up je "po termínu" jen u aktivní pipeline;
// konvertovaný/nezájmový lead žádný follow-up needs.
export function isFollowUpOverdue(stage: LeadStage, nextFollowUpAt: Date | null): boolean {
  if (!nextFollowUpAt || !ACTIVE_LEAD_STAGES.includes(stage)) {
    return false;
  }
  return nextFollowUpAt.getTime() < Date.now();
}

// Pro ranní souhrn hovorů (cron) a sekci „Naplánované hovory dnes“ na /prace
// — „dnes“ je kalendářní den v Europe/Prague, ne UTC den serveru.
export function isTodayInPrague(at: Date, now: Date = new Date()): boolean {
  return formatPragueDate(at) === formatPragueDate(now);
}

export type LeadSortRow = {
  id: string;
  stage: LeadStage;
  nextFollowUpAt: Date | null;
  createdAt: Date;
  /** Jen seznam leadů: null = bez obchodníka. Chybí-li (jiné seznamy), nový lead se nezvýrazňuje. */
  ownerUserId?: string | null;
};

/**
 * Nový lead (17. 11. 2026): ještě nemá obchodníka a je ve fázi „nový“ —
 * typicky čerstvě načtený z formuláře Meta. V seznamu jde nahoru, nejnovější první.
 */
export function isNewUnassignedLead(row: { ownerUserId?: string | null; stage: string }): boolean {
  return row.ownerUserId === null && row.stage === "new";
}

// Security Phase 16.4 — deterministické řazení seznamu leadů. Dřív se
// řadilo jen podle followUpOverdue/nextFollowUpAt a leady beze shody
// zůstávaly ve vzájemně nedefinovaném pořadí = pořadí, v jakém je vrátil
// SQL dotaz bez ORDER BY. To se u PostgreSQL může po jakémkoliv UPDATE
// řádku (přesně to dělá "Uložit zápis" i změna fáze) reálně změnit, takže
// lead bez varování "skočil" jinam v seznamu — nahlášeno na reálném leadu
// (Josef Huňáček), potvrzeno diagnostikou v Preview DB.
//
// Tiebreak musí být stabilní vůči UPDATE, takže NESMÍ použít updatedAt/
// lastContactedAt (ty se update-em právě mění) — použit createdAt (pořadí
// importu/vzniku, update ho nemění) a jako definitivní rozhodčí id.
export function compareLeadsForList(a: LeadSortRow, b: LeadSortRow): number {
  const aNew = isNewUnassignedLead(a);
  const bNew = isNewUnassignedLead(b);
  if (aNew !== bNew) {
    return aNew ? -1 : 1;
  }
  if (aNew && bNew) {
    const newest = b.createdAt.getTime() - a.createdAt.getTime();
    if (newest !== 0) return newest;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  const aOverdue = isFollowUpOverdue(a.stage, a.nextFollowUpAt);
  const bOverdue = isFollowUpOverdue(b.stage, b.nextFollowUpAt);
  if (aOverdue !== bOverdue) {
    return aOverdue ? -1 : 1;
  }

  const aHasFollowUp = a.nextFollowUpAt !== null;
  const bHasFollowUp = b.nextFollowUpAt !== null;
  if (aHasFollowUp !== bHasFollowUp) {
    return aHasFollowUp ? -1 : 1;
  }
  if (aHasFollowUp && bHasFollowUp) {
    const diff = a.nextFollowUpAt!.getTime() - b.nextFollowUpAt!.getTime();
    if (diff !== 0) return diff;
  }

  const createdDiff = a.createdAt.getTime() - b.createdAt.getTime();
  if (createdDiff !== 0) return createdDiff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// GPT/MCP pilot — samostatná poznámka (u leadu i u zákazníka), BEZ zápisu
// hovoru: na rozdíl od validateCallLogInput nemění lastContactedAt ani fázi
// — poznámka z porady nebo od asistenta není telefonát.
export function validateNoteInput(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const body = raw.trim();
  if (!body) {
    return { ok: false, error: "Zadejte text poznámky." };
  }
  if (body.length > 2000) {
    return { ok: false, error: "Poznámka je příliš dlouhá (max. 2000 znaků)." };
  }
  return { ok: true, value: body };
}

export type NextStepInput = {
  nextStepNote: string;
  nextFollowUpAt: string;
  /** "HH:MM" v Europe/Prague; prázdné = 09:00 (DEFAULT_FOLLOW_UP_TIME). */
  nextFollowUpTime?: string;
  /** Výslovné smazání naplánovaného kontaktu (Etapa 0, rozhodnutí 6). */
  clearFollowUp?: boolean;
};

export type ValidatedNextStepInput = {
  nextStepNote: string | null;
  nextFollowUpAt: Date | null;
  clearFollowUp: boolean;
};

// GPT/MCP pilot — "úkol" u leadu = další krok + termín dalšího kontaktu
// (existující pole leads.nextStepNote/nextFollowUpAt). Prázdné pole se
// nikdy nepřepisuje na NULL (stejné pravidlo jako logCallOutcome), takže
// stačí poslat jen to, co se mění — ale aspoň jedno pole musí být.
// Etapa 0: datum bez času = 09:00 Europe/Prague (dřív pevně 12:00 UTC);
// smazat termín jde jen výslovně přes clearFollowUp, nikdy prázdným polem.
export function validateNextStepInput(
  input: NextStepInput
): { ok: true; value: ValidatedNextStepInput } | { ok: false; error: string } {
  const nextStepNote = trimOrNull(input.nextStepNote);
  if (nextStepNote && nextStepNote.length > 500) {
    return { ok: false, error: "Popis dalšího kroku je příliš dlouhý (max. 500 znaků)." };
  }

  const dateRaw = trimOrNull(input.nextFollowUpAt);
  const timeRaw = trimOrNull(input.nextFollowUpTime ?? "");
  // Přísnější formát než u formuláře, protože vstup nepíše člověk do
  // <input type="date">/<input type="time">.
  if (dateRaw && !/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
    return { ok: false, error: "Datum dalšího kontaktu zadejte ve tvaru RRRR-MM-DD." };
  }
  if (timeRaw && !/^\d{2}:\d{2}$/.test(timeRaw)) {
    return { ok: false, error: "Čas dalšího kontaktu zadejte ve tvaru HH:MM." };
  }
  const followUp = parseFollowUpInput(dateRaw, timeRaw);
  if (!followUp.ok) {
    return { ok: false, error: followUp.error };
  }
  const nextFollowUpAt = followUp.value;

  const clearFollowUp = input.clearFollowUp === true;
  if (clearFollowUp && nextFollowUpAt) {
    return { ok: false, error: "Buď zadejte nový termín dalšího kontaktu, nebo ho smažte — ne obojí." };
  }

  if (!nextStepNote && !nextFollowUpAt && !clearFollowUp) {
    return { ok: false, error: "Vyplňte další krok, datum dalšího kontaktu, nebo obojí." };
  }

  return { ok: true, value: { nextStepNote, nextFollowUpAt, clearFollowUp } };
}

/** Text pro ILIKE '%…%' — escapuje zpětné lomítko, % a _, aby se hledal doslovný text, ne vzor. */
export function likePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
