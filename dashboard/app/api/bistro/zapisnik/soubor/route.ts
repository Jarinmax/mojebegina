// Zápisník bistra — nahrání souboru k poznámce (fotka, nahrávka, PDF, dokument).
import { NextResponse } from "next/server";
import { addFile, requireNotesAccess } from "@/lib/bistro/notes";
import { NOTE_FILE_MAX_BYTES } from "@/lib/bistro/notesShared";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Nepovolený požadavek." }, 403);
  if (!(await requireNotesAccess())) return json({ error: "Nemáš oprávnění." }, 403);
  if (Number(request.headers.get("content-length") ?? "0") > NOTE_FILE_MAX_BYTES + 64 * 1024) return json({ error: "Soubor je moc velký (max. 4 MB)." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Neplatný požadavek." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Chybí soubor." }, 400);
  const r = await addFile(String(form.get("noteId") ?? ""), { filename: file.name || "soubor", mimeType: file.type || "application/octet-stream", bytes: new Uint8Array(await file.arrayBuffer()) });
  return r.ok ? json({ ok: true }) : json({ error: r.error }, 400);
}
