// Soubory k úkolu brigádníka — stažení celého souboru (brigádník ?t=odkaz, vedení přihlášením).
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { openTaskFile } from "@/lib/brigadnici/taskFiles";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // velké video se stahuje dlouho

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const token = new URL(request.url).searchParams.get("t") ?? undefined;
  let manager = false;
  if (!token) {
    const auth = await getAuthContext();
    manager = !!auth && isInvoiceIssuer(auth);
  }
  const f = await openTaskFile(id, { token, manager }).catch(() => null);
  if (!f) return new NextResponse("Soubor nebyl nalezen.", { status: 404 });
  return new NextResponse(f.stream, {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Length": String(f.bytes),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
