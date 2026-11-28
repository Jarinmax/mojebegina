// Přehled kaváren (Jarin + Lucie 28. 11. 2026): kolik který firemní zákazník
// (kavárny, bistra, gastro) nakoupil, odhad zisku, jak často objednává,
// trend a stav. Počítá se z faktur (MojeBegina + archiv iDokladu) podle IČO.
// Faktury za montáže (WORK_RE) se nepočítají. Náklad = suroviny + obaly
// z receptur; položky bez receptu odhadem 30 % ceny.
import { profitByMonth, WORK_RE, type InvoiceLine } from "@/lib/ekonomika/beginaProfit";
import type { Recipe, RecipeIngredient } from "@/lib/receptury/recipes";

export const CAFE_STATUSES = ["auto", "seasonal", "paused", "renew", "ended"] as const;
export type CafeStatus = (typeof CAFE_STATUSES)[number];
export const CAFE_STATUS_LABELS: Record<CafeStatus, string> = {
  auto: "Podle nákupů",
  seasonal: "Sezónní",
  paused: "Pozastaveno",
  renew: "Obnovit – volá Jarin",
  ended: "Ukončeno",
};
export const MONTHS_SHORT = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];

export type CafeInvoice = { number: string; date: string; ico: string; name: string; lines: InvoiceLine[] };
export type CafeStatusRow = { ico: string; status: CafeStatus; seasonFrom: number | null; seasonTo: number | null; note: string | null };

export type CafeRow = {
  ico: string;
  name: string;
  organizationId: string | null;
  totalKc: number;
  shippingKc: number;
  goodsKc: number;
  costKc: number;
  profitKc: number;
  purchases: number;
  firstDate: string;
  lastDate: string;
  daysSinceLast: number;
  intervalDays: number | null;
  last30Kc: number;
  prev30Kc: number;
  trend: "up" | "down" | "flat" | null;
  status: CafeStatus;
  seasonFrom: number | null;
  seasonTo: number | null;
  note: string | null;
  /** zobrazený stav: Aktivní / Nenakupuje / Sezónní · … */
  state: "active" | "quiet" | "seasonal" | "paused" | "renew" | "ended";
  stateLabel: string;
  shouldOrder: boolean;
  monthly: { month: string; kc: number }[];
  topProducts: { name: string; quantity: number }[];
};

const dayMs = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / dayMs);

export function inSeason(month: number, from: number | null, to: number | null): boolean {
  if (!from || !to) return true;
  return from <= to ? month >= from && month <= to : month >= from || month <= to;
}

function invoiceCost(inv: CafeInvoice, recipes: Recipe[], ingredients: RecipeIngredient[]) {
  const [m] = profitByMonth([{ number: inv.number, month: 1, lines: inv.lines }], recipes, ingredients);
  if (!m) return { total: 0, shipping: 0, cost: 0 };
  const unknownKc = m.unknown.reduce((s, u) => s + u.totalKc, 0);
  return { total: m.revenueKc, shipping: m.shippingKc, cost: m.ingredientsKc + m.packagingKc + unknownKc * 0.3 };
}

const productKey = (name: string) =>
  name
    .replace(/\s*[–—-]\s*(begina\s*)?3\s*l.*$/i, "")
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/\s+3\s*l\b.*$/i, "")
    .trim();

export function buildCafeOverview(
  invoices: CafeInvoice[],
  statuses: CafeStatusRow[],
  orgByIco: Map<string, { id: string; name: string }>,
  recipes: Recipe[],
  ingredients: RecipeIngredient[],
  today: string,
): { rows: CafeRow[]; monthly: { month: string; kc: number }[] } {
  const statusByIco = new Map(statuses.map((s) => [s.ico, s]));
  const byIco = new Map<string, CafeInvoice[]>();
  const allMonthly = new Map<string, number>();
  for (const inv of invoices) {
    if (!inv.ico || inv.lines.some((l) => WORK_RE.test(l.name))) continue;
    const list = byIco.get(inv.ico) ?? [];
    list.push(inv);
    byIco.set(inv.ico, list);
  }
  const todayMonth = Number(today.slice(5, 7));
  const rows: CafeRow[] = [];
  for (const [ico, list] of byIco) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    let total = 0, shipping = 0, cost = 0, last30 = 0, prev30 = 0;
    const monthly = new Map<string, number>();
    const products = new Map<string, number>();
    for (const inv of list) {
      const c = invoiceCost(inv, recipes, ingredients);
      total += c.total;
      shipping += c.shipping;
      cost += c.cost;
      const age = daysBetween(inv.date, today);
      if (age < 30) last30 += c.total;
      else if (age < 60) prev30 += c.total;
      const mk = inv.date.slice(0, 7);
      monthly.set(mk, (monthly.get(mk) ?? 0) + c.total);
      allMonthly.set(mk, (allMonthly.get(mk) ?? 0) + c.total);
      for (const l of inv.lines) {
        if (l.quantity <= 0 || l.totalKc <= 0 || /doprav|přeprav|poštovné|rozvoz|sleva|krabice/i.test(l.name)) continue;
        const k = productKey(l.name);
        products.set(k, (products.get(k) ?? 0) + l.quantity);
      }
    }
    const dates = [...new Set(list.map((i) => i.date))];
    const gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d));
    const interval = gaps.length >= 2 ? Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null;
    const lastDate = dates[dates.length - 1];
    const since = daysBetween(lastDate, today);
    const st = statusByIco.get(ico);
    const status: CafeStatus = st?.status ?? "auto";
    const seasonal = status === "seasonal" && !inSeason(todayMonth, st?.seasonFrom ?? null, st?.seasonTo ?? null);
    let state: CafeRow["state"];
    if (status === "ended" || status === "paused" || status === "renew") state = status;
    else if (seasonal) state = "seasonal";
    else state = since <= Math.max(45, (interval ?? 30) * 2) ? "active" : "quiet";
    const seasonText = st?.seasonFrom && st?.seasonTo ? ` · ${MONTHS_SHORT[st.seasonFrom - 1]}–${MONTHS_SHORT[st.seasonTo - 1]}` : "";
    const stateLabel =
      state === "active" ? (status === "seasonal" ? `Aktivní (sezóna${seasonText})` : "Aktivní")
      : state === "quiet" ? "Nenakupuje"
      : state === "seasonal" ? `Sezónní${seasonText}`
      : CAFE_STATUS_LABELS[state];
    const shouldOrder = state === "active" && interval !== null && dates.length >= 3 && since > interval * 1.3 && since <= 90;
    const trend = last30 === 0 && prev30 === 0 ? null : last30 > prev30 * 1.15 ? "up" : last30 < prev30 * 0.85 ? "down" : "flat";
    const org = orgByIco.get(ico);
    rows.push({
      ico,
      name: org?.name ?? list[list.length - 1].name,
      organizationId: org?.id ?? null,
      totalKc: total,
      shippingKc: shipping,
      goodsKc: total - shipping,
      costKc: cost,
      profitKc: total - shipping - cost,
      purchases: list.length,
      firstDate: dates[0],
      lastDate,
      daysSinceLast: since,
      intervalDays: interval,
      last30Kc: last30,
      prev30Kc: prev30,
      trend,
      status,
      seasonFrom: st?.seasonFrom ?? null,
      seasonTo: st?.seasonTo ?? null,
      note: st?.note ?? null,
      state,
      stateLabel,
      shouldOrder,
      monthly: [...monthly.entries()].sort().map(([month, kc]) => ({ month, kc })),
      topProducts: [...products.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, quantity]) => ({ name, quantity })),
    });
  }
  rows.sort((a, b) => b.totalKc - a.totalKc);
  return { rows, monthly: [...allMonthly.entries()].sort().map(([month, kc]) => ({ month, kc })) };
}
