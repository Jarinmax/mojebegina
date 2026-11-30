// MĚSÍC V KOSTCE (Lucie 30. 11. 2026): v Přehledu klik na měsíc → příjmy
// a náklady vedle sebe po skupinách, zákazníci a prodané produkty podle
// faktur. Čisté výpočty bez databáze.
import type { EconomyRow } from "./economy";

export type Group = { key: string; label: string; totalHal: number; rows: EconomyRow[] };

const INCOME_GROUPS: { key: string; label: string; re: RegExp | null }[] = [
  { key: "bistro", label: "Bistro", re: /bistro|tržb|storyous|sumup|pokladn/i },
  { key: "jine", label: "Jiné příjmy", re: /montáž|montaz|zprostředk|klimatiz|elektro|servis|revize|wolt/i },
  { key: "begina", label: "Begina", re: null },
];

// Pořadí rozhoduje: „zboží do bistra“ z Lidlu patří do bistra, ne do surovin.
const COST_GROUPS: { key: string; label: string; re: RegExp | null }[] = [
  { key: "bistro", label: "Bistro (zboží, nájem, pokladna)", re: /bistr|storyous|sumup|jandl|maso|chléb|chleb|pepco/i },
  { key: "doprava", label: "Doprava (CoolBalík, Zásilkovna)", re: /cool\s?bal|zásilkovn|zasilkovn|přeprav|kurýr|\bppl\b|\bdpd\b/i },
  { key: "reklama", label: "Reklama a propagace", re: /reklam|meta platforms|facebook|letá[kc]|canva|tisk/i },
  { key: "auto", label: "Auto (nafta, provoz)", re: /diesel|nafta|benzin|natural|motorový olej|nemrznouc|fridex|pneu|myčk/i },
  { key: "software", label: "Software a e-shop", re: /vercel|idoklad|seyfor|apple|hosting|neon|active24|předplatné|google|microsoft/i },
  { key: "obaly", label: "Obaly a etikety", re: /sáč|sac|doypack|obalia|krabic|etiket|termo pásk|kapsič|bag/i },
  {
    key: "suroviny",
    label: "Suroviny",
    re: /cukr|kokos|olej|sůl|koření|kořen|pepř|majorán|kmín|citron|šťáv|lípa|lipov|dýn|brambor|cibul|vanilk|bylin|zelenin|ovoce|mrkev|rajč|passat|víno|aperol|žampion|hlív|špenát|zázvor|ibišek|šípek|heřmánek|meduň|levandul/i,
  },
  { key: "ostatni", label: "Provoz a ostatní", re: null },
];

function pick<T extends { re: RegExp | null }>(groups: T[], row: EconomyRow): T {
  const text = `${row.title} ${row.counterparty ?? ""} ${row.note ?? ""}`;
  return groups.find((g) => g.re === null || g.re.test(text))!;
}

function group(rows: EconomyRow[], defs: { key: string; label: string; re: RegExp | null }[]): Group[] {
  const map = new Map<string, Group>(defs.map((d) => [d.key, { key: d.key, label: d.label, totalHal: 0, rows: [] }]));
  for (const row of rows) {
    const g = map.get(pick(defs, row).key)!;
    g.totalHal += row.amountHal;
    g.rows.push(row);
  }
  return [...map.values()].filter((g) => g.rows.length > 0).sort((a, b) => b.totalHal - a.totalHal);
}

export const groupIncome = (rows: EconomyRow[]) => group(rows.filter((r) => r.kind === "income"), INCOME_GROUPS);
export const groupCosts = (rows: EconomyRow[]) => group(rows.filter((r) => r.kind === "cost"), COST_GROUPS);

/** Begina: kolik je zboží bez dopravy a kolik doprava (podle „bez dopravy“ u příjmu). */
export function splitShipping(rows: EconomyRow[]): { goodsHal: number; shippingHal: number } {
  let goodsHal = 0;
  let shippingHal = 0;
  for (const r of rows) {
    const goods = r.amountNoShippingHal ?? r.amountHal;
    goodsHal += goods;
    shippingHal += r.amountHal - goods;
  }
  return { goodsHal, shippingHal };
}

// ── Zákazníci a produkty podle faktur ───────────────────────────────────

export type InvoiceLineRow = { source: string; number: string; issueDate: string; customerKey: string; customerName: string; email: string | null; item: string; quantity: number; totalKc: number };

export type LineType = "doprava" | "jine" | "sleva" | "zdarma" | "zbozi";
export function lineType(item: string): LineType {
  if (/doprav|přeprav|poštovn|rozvoz|zásilkovn|dobírk|krabice/i.test(item)) return "doprava";
  if (/montáž|montaz|zprostředk|klimatiz|elektroinstal|servis/i.test(item)) return "jine";
  if (/sleva/i.test(item)) return "sleva";
  if (/ochutnávka zdarma/i.test(item)) return "zdarma";
  return "zbozi";
}

export type CustomerRow = { key: string; name: string; email: string | null; invoices: string[]; totalKc: number; goodsKc: number; shippingKc: number; tier: string };

/** Úroveň partnerského programu podle částky zboží (pásma z begina.cz/partnersky-program). */
export function tierLabel(goodsKc: number): string {
  if (goodsKc > 20000) return "individuální dohoda";
  if (goodsKc > 12000) return "7 %";
  if (goodsKc > 8000) return "5 %";
  if (goodsKc > 5000) return "3 %";
  return "–";
}

export function customersFromLines(lines: InvoiceLineRow[]): CustomerRow[] {
  const map = new Map<string, CustomerRow>();
  for (const l of lines) {
    const t = lineType(l.item);
    if (t === "jine") continue;
    const c = map.get(l.customerKey) ?? { key: l.customerKey, name: l.customerName, email: l.email, invoices: [], totalKc: 0, goodsKc: 0, shippingKc: 0, tier: "" };
    if (!c.invoices.includes(l.number)) c.invoices.push(l.number);
    c.totalKc += l.totalKc;
    if (t === "doprava") c.shippingKc += l.totalKc;
    else c.goodsKc += l.totalKc;
    if (!c.email && l.email) c.email = l.email;
    map.set(l.customerKey, c);
  }
  return [...map.values()].map((c) => ({ ...c, tier: "–" })).sort((a, b) => b.goodsKc - a.goodsKc || a.name.localeCompare(b.name, "cs"));
}

/** Součet položek faktur, které nejsou prodej Beginy (montáže, zprostředkování…) – v zákaznících nejsou. */
export function otherWorkKc(lines: InvoiceLineRow[]): number {
  return lines.filter((l) => lineType(l.item) === "jine").reduce((s, l) => s + l.totalKc, 0);
}

/** Klient partnerského programu (jen e-shopové objednávky měsíce) – viz evaluatePartnerMonth. */
export type PartnerTierClient = { key: string; emails: string[]; goodsKc: number };

/**
 * Úroveň na další měsíc JEN podle objednávek z e-shopu (Lucie 30. 11. 2026:
 * Art-n-coffee nakupuje mimo e-shop, takže do partnerského programu nespadá).
 * Zákazník z faktur se spáruje s klientem programu podle IČO nebo e-mailu.
 */
export function applyPartnerTiers(customers: CustomerRow[], clients: PartnerTierClient[]): CustomerRow[] {
  return customers.map((c) => {
    const email = (c.email ?? (c.key.includes("@") ? c.key : "")).toLowerCase();
    const client = clients.find((p) => p.key === `ico:${c.key}` || (email && p.emails.includes(email)));
    return { ...c, tier: client ? tierLabel(client.goodsKc) : "–" };
  });
}

/** Název položky z faktury → přesný název z e-shopu + balení. */
export function normalizeProduct(item: string): { product: string; pack: string } {
  const name = item.trim();
  const ml = /(\d+)\s*ml\s*$/i.exec(name);
  if (/^ochutnávkový set sirup/i.test(name)) return { product: "Ochutnávkový set sirupů 5 × 100 ml", pack: "set" };
  if (/^ochutnávka polévek/i.test(name)) return { product: "Ochutnávka polévek 3 × 450 ml", pack: "set" };
  const pack = ml ? `${ml[1]} ml` : "3 l";
  let product = name.replace(/\s*[–-]?\s*(begina\s*)?\d+([.,]\d+)?\s*(l|ml)\s*$/i, "").trim();
  if (/^rajčatová polévka s (červenou )?řepou/i.test(product)) product = "Rajčatová polévka s červenou řepou";
  else if (/^(rajčatová|tomatová)/i.test(product)) product = "Tomatová polévka";
  else if (/^dýňová/i.test(product)) product = "Dýňová polévka";
  else if (/^gulášová/i.test(product)) product = "Gulášová polévka z hlívy ústřičné";
  return { product, pack };
}

export type ProductRow = { product: string; pack: string; quantity: number; totalKc: number };

export function productsFromLines(lines: InvoiceLineRow[]): ProductRow[] {
  const map = new Map<string, ProductRow>();
  for (const l of lines) {
    if (lineType(l.item) !== "zbozi") continue;
    const { product, pack } = normalizeProduct(l.item);
    const key = `${product}|${pack}`;
    const p = map.get(key) ?? { product, pack, quantity: 0, totalKc: 0 };
    p.quantity += l.quantity;
    p.totalKc += l.totalKc;
    map.set(key, p);
  }
  return [...map.values()].sort((a, b) => b.totalKc - a.totalKc || b.quantity - a.quantity);
}
