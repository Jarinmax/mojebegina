// Prodej na místě (Lucie 7. 12. 2026) – Jarin na ochutnávce: IČO → faktura hotově / QR.
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { listSaleProducts } from "@/lib/prodej/sale";
import Link from "next/link";
import { activeEetCert } from "@/lib/eet/certServer";
import SaleView from "./SaleView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prodej na místě — Begina" };

export default async function ProdejPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  const [products, eet] = await Promise.all([listSaleProducts(), activeEetCert()]);
  return (
    <>
      {/* EET 2.0 (Lucie 11. 12. 2026): bez certifikátu upozornit, kde ho nahrát. */}
      {!eet && (
        <Link href="/rizeni-firmy/eet" className="mx-auto mt-3 block max-w-xl rounded-2xl border border-amber-500/50 bg-amber-500/10 p-3 text-base font-semibold">
          ⚠️ EET: nahrajte pokladní certifikát → tržby se pak do EET pošlou samy
        </Link>
      )}
      <SaleView products={products} />
    </>
  );
}
