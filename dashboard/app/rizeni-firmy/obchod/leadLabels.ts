// Security Phase 16 (Obchod/CRM 1.0) — sdílené popisky/barvy, stejný vzor
// jako orderLabels.ts.
import type { LeadStage, LeadSource, VenueType } from "@/lib/data/leadValidation";

export const STAGE_LABELS: Record<LeadStage, string> = {
  new: "Lead",
  contacted: "Kontaktován",
  interested: "Zájem",
  sample_offer: "Vzorek/Nabídka",
  negotiating: "Jednání",
  converted: "Zákazník",
  callback_later: "Ozvat se později",
  not_interested: "Nezájem",
  // Lucie 5. 12. 2026: „Newsletter“ sváděl k posílání e-mailů bez souhlasu → „Nedovoláno“.
  newsletter: "Nedovoláno",
};

export const STAGE_CLASSES: Record<LeadStage, string> = {
  new: "bg-neutral-100 text-neutral-700 border-neutral-200",
  contacted: "bg-sky-50 text-sky-700 border-sky-200",
  interested: "bg-sky-50 text-sky-700 border-sky-200",
  sample_offer: "bg-amber-50 text-amber-700 border-amber-200",
  negotiating: "bg-amber-50 text-amber-700 border-amber-200",
  converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  callback_later: "bg-neutral-100 text-neutral-500 border-neutral-200",
  not_interested: "bg-neutral-100 text-neutral-400 border-neutral-200 line-through",
  newsletter: "bg-violet-50 text-violet-700 border-violet-200",
};

export const SOURCE_LABELS: Record<LeadSource, string> = {
  existing_database: "Existující databáze",
  bistro: "Bistro",
  eshop: "E-shop",
  akce: "Akce/trh",
  doporuceni: "Doporučení",
  inbound: "Inbound poptávka",
  vlastni_akvizice: "Vlastní akvizice",
  meta: "Meta (Facebook/Instagram)",
  web_kavarny: "Web – pro kavárny",
  web_uvod: "Web – úvod",
  web_ochutnavka: "Web – ochutnávka do provozu",
};

export const VENUE_TYPE_LABELS: Record<VenueType, string> = {
  kavarna: "Kavárna",
  bistro: "Bistro",
  restaurace: "Restaurace",
  hospoda: "Hospoda",
  hotel: "Hotel / penzion",
  cukrarna: "Cukrárna",
  pekarna: "Pekárna",
  benzinka: "Benzínka",
  jidelna: "Jídelna / kantýna",
  soukroma_osoba: "Soukromá osoba",
  jine: "Jiné",
};
