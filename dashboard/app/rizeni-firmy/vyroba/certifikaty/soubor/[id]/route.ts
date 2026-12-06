// Certifikáty a specifikace — zobrazení souboru (privátní Blob, přístup jako Výroba).
import { NextResponse } from "next/server";
import { openCertificateFile } from "@/lib/vyroba/certificates";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  const file = await openCertificateFile(id);
  if (!file) return new NextResponse("Soubor nebyl nalezen.", { status: 404 });
  return new NextResponse(file.stream, {
    headers: {
      "content-type": file.mimeType,
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      "cache-control": "private, no-store",
    },
  });
}
