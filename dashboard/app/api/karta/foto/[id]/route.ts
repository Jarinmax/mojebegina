// Brigádníci — zobrazení fotky úkolu: vedení (Lucie, Jarin), kontrolní osoba svěřená na ten den (0075) nebo brigádník
// se svým odkazem (?t=token). R2 → podepsaný odkaz na 5 minut, Blob → stream.
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { photoKeyFor } from "@/lib/brigadnici/server";
import { getPhotoStorage } from "@/lib/prace/photoStorage";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const missing = () => new NextResponse("Fotka nebyla nalezena.", { status: 404, headers: noStore });

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const token = new URL(request.url).searchParams.get("t") ?? undefined;
    let manager = false;
    let userId: string | undefined;
    if (!token) {
      const auth = await getAuthContext();
      manager = !!auth && isInvoiceIssuer(auth);
      userId = auth?.userId;
    }
    const key = await photoKeyFor(id, { token, manager, userId });
    const storage = getPhotoStorage();
    if (!key || !storage) return missing();
    if (storage.read) {
      const stream = await storage.read(key);
      if (!stream) return missing();
      return new NextResponse(stream, { headers: { ...noStore, "Content-Type": "image/jpeg", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" } });
    }
    if (!storage.signedGetUrl) return missing();
    return NextResponse.redirect(await storage.signedGetUrl(key), { status: 302, headers: noStore });
  } catch (error) {
    console.error("Brigádníci: zobrazení fotky selhalo", error);
    return missing();
  }
}
