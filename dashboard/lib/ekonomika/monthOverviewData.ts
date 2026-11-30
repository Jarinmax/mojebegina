// Měsíc v kostce — sestavení všech dat pro stránku i export (Excel, PDF).
import { profitByMonth } from "./beginaProfit";
import { loadProfitInvoices } from "./beginaProfitServer";
import type { EconomyRow } from "./economy";
import { loadEconomyYear } from "./economyServer";
import { applyPartnerTiers, customersFromLines, otherWorkKc, groupCosts, groupIncome, productsFromLines, splitShipping, type CustomerRow, type Group, type InvoiceLineRow, type ProductRow } from "./monthOverview";
import { loadMonthInvoiceLines } from "./monthOverviewServer";
import { db } from "@/lib/db/client";
import { evaluatePartnerMonth } from "@/lib/eshop/partnerMonthly";
import { loadPartnerMonthRows } from "@/lib/eshop/partnerMonthlyServer";
import { loadRecipes, recipeTablesExist } from "@/lib/receptury/recipesServer";

export type MonthOverview = {
  year: number;
  month: number;
  incomeHal: number;
  costHal: number;
  income: Group[];
  costs: Group[];
  begina: { goodsHal: number; shippingHal: number };
  profit: { revenueKc: number; ingredientsKc: number; packagingKc: number; profitKc: number } | null;
  customers: CustomerRow[];
  products: ProductRow[];
  invoiceLines: InvoiceLineRow[];
  /** montáže a jiné práce na fakturách (Kč) – v zákaznících nejsou; 0 = žádné */
  otherKc: number;
};

export async function loadMonthOverview(year: number, month: number): Promise<MonthOverview> {
  const [yearRows, lines, profitInvoices, recipesReady, partnerRows] = await Promise.all([loadEconomyYear(year), loadMonthInvoiceLines(year, month), loadProfitInvoices(year), recipeTablesExist(), loadPartnerMonthRows(db, { year, month })]);
  const rows: EconomyRow[] = yearRows.filter((r) => Number(r.entryDate.slice(5, 7)) === month);
  const income = groupIncome(rows);
  const costs = groupCosts(rows);
  const beginaRows = income.find((g) => g.key === "begina")?.rows ?? [];
  let profit: MonthOverview["profit"] = null;
  if (recipesReady) {
    const { recipes, ingredients } = await loadRecipes();
    const m = profitByMonth(profitInvoices, recipes, ingredients).find((p) => p.month === month);
    if (m) profit = { revenueKc: m.revenueKc, ingredientsKc: m.ingredientsKc, packagingKc: m.packagingKc, profitKc: m.revenueKc - m.ingredientsKc - m.packagingKc };
  }
  return {
    year,
    month,
    incomeHal: rows.filter((r) => r.kind === "income").reduce((s, r) => s + r.amountHal, 0),
    costHal: rows.filter((r) => r.kind === "cost").reduce((s, r) => s + r.amountHal, 0),
    income,
    costs,
    begina: splitShipping(beginaRows),
    profit,
    customers: applyPartnerTiers(customersFromLines(lines), evaluatePartnerMonth(partnerRows)),
    products: productsFromLines(lines),
    invoiceLines: lines,
    otherKc: otherWorkKc(lines),
  };
}
