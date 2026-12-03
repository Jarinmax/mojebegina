// Zápisník bistra — zobrazení / přehrání souboru (jen Jaroslav a Lucie).
import { NextResponse } from "next/server";
import { openFile, requireNotesAccess } from "@/lib/bistro/notes";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await requireNotesAccess())) return new NextResponse("Nemáš oprávnění.", { status: 403 });
  const { id } = await ctx.params;
  const f = await openFile(id).catch(() => null);
  if (!f) return new NextResponse("Soubor nebyl nalezen.", { status: 404 });
  return new NextResponse(f.stream, {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
