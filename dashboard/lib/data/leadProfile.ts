// Profil podniku u leadu (Jarin 7. 12. 2026): „Potřebuju vědět, s kým mluvím —
// jestli je to kavárna, hospoda, benzínka, kolik má míst, jestli má kuchyň.
// Ať nás systém při hovoru vyzve, na co se zeptat.“ Čistá logika bez DB.
import { VENUE_TYPES, type VenueType } from "./leadValidation";

export const VENUE_ICONS: Record<string, string> = {
  kavarna: "☕",
  bistro: "🥪",
  restaurace: "🍽️",
  hospoda: "🍺",
  hotel: "🏨",
  cukrarna: "🍰",
  pekarna: "🥐",
  benzinka: "⛽",
  jidelna: "🍲",
  soukroma_osoba: "👤",
  jine: "🏷️",
};

export const KITCHEN_VALUES = ["vlastni", "dovazi", "nevari"] as const;
export type Kitchen = (typeof KITCHEN_VALUES)[number];
export const KITCHEN_LABELS: Record<Kitchen, string> = {
  vlastni: "Vlastní kuchyň",
  dovazi: "Nemá kuchyň – jídlo dováží",
  nevari: "Jídlo vůbec nemá",
};
export const KITCHEN_SHORT: Record<Kitchen, string> = {
  vlastni: "vlastní kuchyň",
  dovazi: "bez kuchyně, jídlo dováží",
  nevari: "bez jídla",
};

export const SOUP_NOW_VALUES = ["nemaji", "vari_sami", "kupuji"] as const;
export type SoupNow = (typeof SOUP_NOW_VALUES)[number];
export const SOUP_NOW_LABELS: Record<SoupNow, string> = {
  nemaji: "Polévku nemají",
  vari_sami: "Vaří si sami",
  kupuji: "Kupují od jiného dodavatele",
};

export type LeadProfile = {
  venueType: string | null;
  seats: number | null;
  kitchen: string | null;
  soupNow: string | null;
  soupSupplier: string | null;
};

/** Soukromá osoba nemá míst ani kuchyň — na to se neptat. */
function isPrivate(p: LeadProfile): boolean {
  return p.venueType === "soukroma_osoba";
}

/** „Jiné“ z importu často znamená „nevíme“ — proto se na typ ptá i u „Jiné“. */
export function venueUnknown(p: LeadProfile): boolean {
  return !p.venueType || p.venueType === "jine" || !VENUE_TYPES.includes(p.venueType as VenueType);
}

export type ProfileQuestion = { key: "venueType" | "seats" | "kitchen" | "soupNow"; question: string };

export function missingProfileQuestions(p: LeadProfile): ProfileQuestion[] {
  const out: ProfileQuestion[] = [];
  if (venueUnknown(p)) out.push({ key: "venueType", question: "Jaký je to podnik?" });
  if (isPrivate(p)) return out;
  if (p.seats === null) out.push({ key: "seats", question: "Kolik máte míst k sezení?" });
  if (!p.kitchen) out.push({ key: "kitchen", question: "Máte vlastní kuchyň, nebo jídlo dovážíte?" });
  if (!p.soupNow) out.push({ key: "soupNow", question: "Nabízíte teď polévku? Vaříte si ji, nebo ji kupujete?" });
  return out;
}

/** Jeden řádek profilu, např. „Kavárna · Teplice · 50 míst · vlastní kuchyň · polévku kupují (Bidfood)“. */
export function profileSummaryParts(p: LeadProfile, venueLabel: string | null): string[] {
  const parts: string[] = [];
  if (venueLabel && !venueUnknown(p)) parts.push(venueLabel);
  if (p.seats !== null) parts.push(`${p.seats} míst`);
  if (p.kitchen && (KITCHEN_VALUES as readonly string[]).includes(p.kitchen)) parts.push(KITCHEN_SHORT[p.kitchen as Kitchen]);
  if (p.soupNow === "nemaji") parts.push("polévku nemají");
  if (p.soupNow === "vari_sami") parts.push("polévku si vaří");
  if (p.soupNow === "kupuji") parts.push(`polévku kupují${p.soupSupplier ? ` (${p.soupSupplier})` : ""}`);
  return parts;
}

export type ProfileInput = {
  venueType?: string | null;
  seats?: string | number | null;
  kitchen?: string | null;
  soupNow?: string | null;
  soupSupplier?: string | null;
};

export type ValidatedProfile = Partial<{
  venueType: VenueType;
  seats: number | null;
  kitchen: Kitchen | null;
  soupNow: SoupNow | null;
  soupSupplier: string | null;
}>;

/** Ověří jen vyplněná pole; prázdné pole = beze změny. */
export function validateProfileInput(input: ProfileInput): { ok: true; value: ValidatedProfile } | { ok: false; error: string } {
  const v: ValidatedProfile = {};
  if (input.venueType !== undefined && input.venueType !== null && input.venueType !== "") {
    if (!VENUE_TYPES.includes(input.venueType as VenueType)) return { ok: false, error: "Neznámý typ podniku." };
    v.venueType = input.venueType as VenueType;
  }
  if (input.seats !== undefined && input.seats !== null && String(input.seats).trim() !== "") {
    const n = Number(String(input.seats).replace(/\s/g, ""));
    if (!Number.isInteger(n) || n < 0 || n > 5000) return { ok: false, error: "Počet míst musí být celé číslo 0–5000." };
    v.seats = n;
  }
  if (input.kitchen !== undefined && input.kitchen !== null && input.kitchen !== "") {
    if (!(KITCHEN_VALUES as readonly string[]).includes(input.kitchen)) return { ok: false, error: "Neznámá volba kuchyně." };
    v.kitchen = input.kitchen as Kitchen;
  }
  if (input.soupNow !== undefined && input.soupNow !== null && input.soupNow !== "") {
    if (!(SOUP_NOW_VALUES as readonly string[]).includes(input.soupNow)) return { ok: false, error: "Neznámá volba polévky." };
    v.soupNow = input.soupNow as SoupNow;
  }
  if (input.soupSupplier !== undefined && input.soupSupplier !== null) {
    const t = input.soupSupplier.trim().slice(0, 120);
    v.soupSupplier = t === "" ? null : t;
  }
  if (Object.keys(v).length === 0) return { ok: false, error: "Nic k uložení." };
  return { ok: true, value: v };
}
