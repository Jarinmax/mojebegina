import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { economyTableExists } from "@/lib/ekonomika/economyServer";
import { loadMonthOverview } from "@/lib/ekonomika/monthOverviewData";
import { pragueYearMonth } from "@/lib/eshop/partnerMonthlyServer";
import MesicView from "./MesicView";

// MĚSÍC V KOSTCE (Lucie 30. 11. 2026): klik na měsíc v Přehledu → příjmy
// a náklady vedle sebe, zákazníci a produkty podle faktur, export do Excelu
// a PDF. Vidí jen Lucie a Jarin.
export const dynamic = "force-dynamic";

export default async function MesicPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  if (!(await economyTableExists())) notFound();
  const sp = await props.searchParams;
  const now = pragueYearMonth(new Date());
  const y = Number(typeof sp.rok === "string" ? sp.rok : "");
  const m = Number(typeof sp.mesic === "string" ? sp.mesic : "");
  const year = Number.isInteger(y) && y >= 2020 && y <= now.year ? y : now.year;
  const month = Number.isInteger(m) && m >= 1 && m <= 12 ? m : now.month;
  const data = await loadMonthOverview(year, month);
  const tab = sp.tab === "produkty" ? "produkty" : sp.tab === "zakaznici" ? "zakaznici" : "penize";
  return <MesicView data={data} tab={tab} isCurrent={year === now.year && month === now.month} />;
}
