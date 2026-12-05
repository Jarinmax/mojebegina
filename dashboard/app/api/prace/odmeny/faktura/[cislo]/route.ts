// PDF faktury k Jardově provizi (Lucie 5. 12. 2026). Jarda smí otevřít jen faktury,
// ze kterých se mu počítá provize; Jarin a Lucie stejné faktury taky.
import { getAuthContext } from "@/lib/data/authContext";
import { canViewJardaRewards } from "@/lib/data/jardaRewards";
import { invoicePdfByNumber, jardaAllowedInvoiceNumbers } from "@/lib/obchod/jardaInvoices";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ cislo: string }> }) {
  const ctx = await getAuthContext();
  if (!canViewJardaRewards(ctx)) return new Response("Nepřihlášeno", { status: 401 });
  const { cislo } = await params;
  const allowed = await jardaAllowedInvoiceNumbers();
  if (!allowed.has(cislo)) return new Response("Tuto fakturu nemáte oprávnění otevřít.", { status: 403 });
  const pdf = await invoicePdfByNumber(cislo);
  if (!pdf) return new Response("PDF faktury se nenašlo.", { status: 404 });
  return new Response(Buffer.from(pdf.contentBase64, "base64"), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdf.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
