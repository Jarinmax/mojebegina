// Soubor nahraný do Fotek na e-shop (privátní Blob) — jen pro vedení (jako /rizeni-firmy).
import { getAuthContext } from "@/lib/data/authContext";
import { isAdminOrExecutive } from "@/lib/data/adminAuth";
import { openMediaUpload } from "@/lib/fotky-eshop/uploads";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx || ctx.roleSelectionRequired || !isAdminOrExecutive(ctx)) return new Response("Nepřihlášeno", { status: 401 });
  const { id } = await params;
  const file = await openMediaUpload(id);
  if (!file) return new Response("Nenalezeno", { status: 404 });
  return new Response(file.stream, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
