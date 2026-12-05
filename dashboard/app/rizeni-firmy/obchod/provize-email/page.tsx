// Náhled měsíčního e-mailu s provizemi Jardy (Lucie 5. 12. 2026: „pošli první mě, ať ho vidím“).
// Jen Jarin a Lucie; ?mesic=RRRR-MM, výchozí minulý měsíc.
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isJardaCardManager } from "@/lib/data/jardaRewards";
import { pragueYearMonth } from "@/lib/eshop/partnerMonthlyServer";
import { previousMonth } from "@/lib/obchod/jardaMonthlyEmail";
import { buildJardaMonthly, JARDA_EMAIL } from "@/lib/obchod/jardaMonthlyServer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Náhled e-mailu – provize Jardy" };

export default async function ProvizeEmailPage({ searchParams }: { searchParams: Promise<{ mesic?: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx || !isJardaCardManager(ctx)) notFound();
  const m = /^(\d{4})-(\d{2})$/.exec((await searchParams).mesic ?? "");
  const target = m ? { year: Number(m[1]), month: Number(m[2]), key: `${m[1]}-${m[2]}` } : previousMonth(pragueYearMonth(new Date()));
  const { content, invoiceNumbers } = await buildJardaMonthly(target, false);
  return (
    <div className="mt-3 max-w-xl">
      <p className="mb-1 text-sm text-neutral-500">Komu: {JARDA_EMAIL}, info@begina.cz · chodí 1. pracovní den od 2. v měsíci v 11:13</p>
      <p className="mb-1 text-sm font-semibold">Předmět: {content.subject}</p>
      <p className="mb-3 text-sm text-neutral-600">Přílohy: {invoiceNumbers.length ? invoiceNumbers.map((n) => `faktura ${n}.pdf`).join(", ") : "žádné"}</p>
      <div className="rounded-xl bg-white p-4 ring-1 ring-neutral-200" dangerouslySetInnerHTML={{ __html: content.html }} />
    </div>
  );
}
