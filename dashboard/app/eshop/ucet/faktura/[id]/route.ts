// Faktura PDF pro přihlášeného zákazníka (Lucie 8. 12. 2026) – jen k vlastní objednávce (podle e-mailu).
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { loadIssuedPdf } from "@/lib/eshop/invoicing/issue";
import { getAccountEmail, orderBelongsTo } from "@/lib/eshop/account/server";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, ctx: RouteContext<"/eshop/ucet/faktura/[id]">) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  const email = await getAccountEmail();
  if (!email) return NextResponse.redirect(new URL("/prihlaseni", request.url));
  if (!(await orderBelongsTo(id, email))) return new NextResponse("Nenalezeno", { status: 404 });
  const pdf = await loadIssuedPdf(db, id).catch(() => null);
  if (!pdf) return new NextResponse("Faktura k objednávce zatím není k dispozici. Napište nám prosím na info@begina.cz.", { status: 404 });
  return new NextResponse(new Uint8Array(Buffer.from(pdf.contentBase64, "base64")), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${pdf.filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
