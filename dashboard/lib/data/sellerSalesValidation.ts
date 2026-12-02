// Vlastní prodeje prodejce — čistá logika bez databáze (rozhodnutí Jaroslava
// Vinera 2. 12. 2026, mimo písemnou dohodu ze 14. 11. 2026):
//   • Jarda zapíše, co sám prodal (Begina, kapsička…), zákazník platí Begině
//     nebo v bistru,
//   • odměna 10 % z ceny prodeje, jen z prodejů potvrzených vedením (Viner,
//     Lucie), vyúčtování podle měsíce prodeje,
//   • zamítnutý / zrušený prodej se nepočítá.
import type { RewardLine } from "./jardaRewardsValidation";

export const OWN_SALE_PERCENT = 10;

export type PaidTo = "begina" | "bistro";
export const PAID_TO_LABEL: Record<PaidTo, string> = { begina: "zaplaceno Begině", bistro: "zaplaceno v bistru" };

export type OwnSale = {
  id: string;
  soldOn: string; // YYYY-MM-DD
  itemName: string;
  quantity: number;
  unitPriceKc: number;
  totalKc: number;
  paidTo: PaidTo;
  customer: string | null;
  confirmedAt: Date | null;
  rejectedAt: Date | null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export const isCountedSale = (s: Pick<OwnSale, "confirmedAt" | "rejectedAt">) => s.confirmedAt !== null && s.rejectedAt === null;

/** Řádky odměny za potvrzené vlastní prodeje (do měsíčního vyúčtování). */
export function ownSaleLines(sales: readonly OwnSale[]): (RewardLine & { customer: string })[] {
  return sales
    .filter(isCountedSale)
    .sort((a, b) => (a.soldOn < b.soldOn ? -1 : a.soldOn > b.soldOn ? 1 : 0))
    .map((s) => ({
      orderId: s.id,
      orderNumber: null,
      orderedAt: new Date(`${s.soldOn}T12:00:00.000Z`),
      month: s.soldOn.slice(0, 7),
      kind: "own_sale" as const,
      label: `${OWN_SALE_PERCENT} % z vlastního prodeje`,
      baseKc: s.totalKc,
      percent: OWN_SALE_PERCENT,
      amountKc: round2((s.totalKc * OWN_SALE_PERCENT) / 100),
      customer: `Vlastní prodej: ${s.quantity}× ${s.itemName}${s.customer ? ` (${s.customer})` : ""}`,
    }));
}

export type SaleInput = { soldOn: string; quantity: number; unitPriceKc: number; paidTo: string; itemName: string };

/** Validace formuláře; vrací chybu česky nebo null. */
export function validateSale(input: SaleInput, today: string): string | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(input.soldOn)) return "Neplatné datum prodeje.";
  if (input.soldOn > today) return "Datum prodeje nemůže být v budoucnu.";
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 1000) return "Počet kusů musí být celé číslo 1–1000.";
  if (!Number.isInteger(input.unitPriceKc) || input.unitPriceKc < 0 || input.unitPriceKc > 100_000) return "Cena za kus musí být celé číslo v Kč.";
  if (input.paidTo !== "begina" && input.paidTo !== "bistro") return "Vyberte, komu zákazník zaplatil.";
  if (!input.itemName.trim()) return "Vyberte, co jste prodal/a.";
  return null;
}
