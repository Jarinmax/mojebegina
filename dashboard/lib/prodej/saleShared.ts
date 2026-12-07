// Prodej na místě – čistá logika (Lucie 7. 12. 2026): skupiny zboží v nabídce.
export type SaleGroup = "polevky" | "sirupy3" | "sirupy500" | "svaraky" | "caje" | "ostatni";
export type SaleProduct = { sku: string; name: string; unitPriceKc: number; group: SaleGroup };

export const SALE_GROUPS: { key: SaleGroup; label: string }[] = [
  { key: "polevky", label: "🥣 Polévky 3 l" },
  { key: "sirupy3", label: "🍯 Sirupy 3 l" },
  { key: "sirupy500", label: "🧃 Sirupy 500 ml (sáčky)" },
  { key: "svaraky", label: "🍷 Svařáky a koktejly 3 l" },
  { key: "caje", label: "🍵 Čaje a limonády 3 l" },
  { key: "ostatni", label: "Ostatní" },
];

export function saleGroupOf(category: string | null, volumeMl: number): SaleGroup {
  const c = (category ?? "").toLowerCase();
  if (c.includes("polev")) return "polevky";
  if (c.includes("sirup")) return volumeMl === 500 ? "sirupy500" : "sirupy3";
  if (c.includes("svar") || c.includes("koktej") || c.includes("alko")) return "svaraky";
  if (c.includes("caj") || c.includes("čaj") || c.includes("ovoc") || c.includes("napoj") || c.includes("limon")) return "caje";
  return volumeMl === 500 ? "sirupy500" : "ostatni";
}
