// Prodej na místě (Lucie 7. 12. 2026) – Jarin na ochutnávce: IČO → faktura hotově / QR.
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { listSaleProducts } from "@/lib/prodej/sale";
import SaleView from "./SaleView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prodej na místě — Begina" };

export default async function ProdejPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  return <SaleView products={await listSaleProducts()} />;
}
