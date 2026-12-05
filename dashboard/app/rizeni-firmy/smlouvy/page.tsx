// Smlouvy a dohody (Lucie 5. 12. 2026) – Řízení firmy → Kancelář. Jen Jaroslav a Lucie.
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { listContracts } from "@/lib/smlouvy/contracts";
import ContractsView from "./ContractsView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Smlouvy a dohody — Řízení firmy" };

const pragueDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" });

export default async function SmlouvyPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  const contracts = await listContracts();
  return <ContractsView contracts={contracts} today={pragueDay.format(new Date())} />;
}
