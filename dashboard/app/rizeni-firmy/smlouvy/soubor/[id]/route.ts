// Smlouvy — zobrazení nahraného souboru smlouvy (privátní Blob, jen Jaroslav a Lucie).
import { NextResponse } from "next/server";
import { ContractAccessError, openContractFile } from "@/lib/smlouvy/contracts";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: RouteContext<"/rizeni-firmy/smlouvy/soubor/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  try {
    const file = await openContractFile(id);
    if (!file) return new NextResponse("Soubor nebyl nalezen.", { status: 404 });
    return new NextResponse(file.stream, {
      headers: {
        "content-type": file.mimeType,
        "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof ContractAccessError) return new NextResponse(error.message, { status: 403 });
    throw error;
  }
}
