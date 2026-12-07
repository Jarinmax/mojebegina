// Úřady a dopisy (Lucie 7. 12. 2026) – samostatná sekce Řízení firmy. Jen Jaroslav a Lucie.
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { listLetters } from "@/lib/urady/letters";
import { archiveLetterAction } from "./actions";
import LettersView from "./LettersView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Úřady a dopisy — Řízení firmy" };

const pragueDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" });

export default async function UradyPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  const letters = await listLetters();
  return <LettersView letters={letters} today={pragueDay.format(new Date())} archiveAction={archiveLetterAction} />;
}
