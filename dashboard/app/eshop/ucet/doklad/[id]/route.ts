// PDF faktury z Můj účet – i starší z iDokladu (Lucie 8. 12. 2026). Jen faktury přihlášeného zákazníka.
import { NextResponse } from "next/server";
import { getAccountEmail, loadAccountInvoicePdf } from "@/lib/eshop/account/server";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, ctx: RouteContext<"/eshop/ucet/doklad/[id]">) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  const email = await getAccountEmail();
  if (!email) return NextResponse.redirect(new URL("/prihlaseni", request.url));
  const pdf = (await loadAccountInvoicePdf(email, "m", id).catch(() => null)) ?? (await loadAccountInvoicePdf(email, "a", id).catch(() => null));
  if (!pdf) return new NextResponse("Nenalezeno", { status: 404 });
  return new NextResponse(new Uint8Array(Buffer.from(pdf.base64, "base64")), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${pdf.filename.replace(/[^\w.-]/g, "_")}"`,
      "cache-control": "private, no-store",
    },
  });
}
