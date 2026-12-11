// EET 2.0 (Lucie 11. 12. 2026): nahrání pokladního certifikátu pro Prodej na místě.
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { activeEetCert } from "@/lib/eet/certServer";
import EetCertForm from "./EetCertForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "EET – Begina" };

export default async function EetPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  return <EetCertForm initial={await activeEetCert()} />;
}
