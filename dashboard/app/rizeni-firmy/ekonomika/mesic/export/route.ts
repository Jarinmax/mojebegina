// Měsíc v kostce — „Stáhnout do Excelu“ / „Stáhnout PDF“. Jen Jaroslav a Lucie.
import { NextResponse, type NextRequest } from "next/server";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { loadMonthOverview } from "@/lib/ekonomika/monthOverviewData";
import { monthOverviewPdf, monthOverviewXlsx } from "@/lib/ekonomika/monthOverviewExport";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) return new NextResponse("Nemáte přístup.", { status: 403 });
  const p = request.nextUrl.searchParams;
  const year = Number(p.get("rok"));
  const month = Number(p.get("mesic"));
  const format = p.get("format") === "pdf" ? "pdf" : "xlsx";
  if (!Number.isInteger(year) || year < 2020 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
    return new NextResponse("Neplatný měsíc.", { status: 400 });
  }
  const data = await loadMonthOverview(year, month);
  const castParam = p.get("cast");
  const cast = castParam === "zakaznici" || castParam === "produkty" ? castParam : undefined;
  const name = `begina-${cast ?? "mesic"}-${year}-${String(month).padStart(2, "0")}`;
  if (format === "pdf") {
    const pdf = await monthOverviewPdf(data, cast);
    return new NextResponse(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}.pdf"` } });
  }
  const xlsx = monthOverviewXlsx(data);
  return new NextResponse(new Uint8Array(xlsx), {
    headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${name}.xlsx"` },
  });
}
