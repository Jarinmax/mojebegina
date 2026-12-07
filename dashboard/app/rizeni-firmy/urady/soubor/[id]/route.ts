// Úřady a dopisy — zobrazení nahraného dopisu (privátní Blob, jen Jaroslav a Lucie).
import { NextResponse } from "next/server";
import { LetterAccessError, openLetterFile } from "@/lib/urady/letters";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  try {
    const file = await openLetterFile(id);
    if (!file) return new NextResponse("Soubor nebyl nalezen.", { status: 404 });
    return new NextResponse(file.stream, {
      headers: {
        "content-type": file.mimeType,
        "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof LetterAccessError) return new NextResponse(error.message, { status: 403 });
    throw error;
  }
}
