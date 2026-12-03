// Soubory k úkolu brigádníka — zápis po nahrání všech částí.
import { NextResponse } from "next/server";
import { registerTaskFile } from "@/lib/brigadnici/taskFiles";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Nepovolený požadavek." }, { status: 403 });
  const b = (await request.json().catch(() => null)) as { token?: string; taskId?: string; fileId?: string; filename?: string; mimeType?: string; bytes?: number } | null;
  if (!b) return NextResponse.json({ error: "Neplatný požadavek." }, { status: 400 });
  const r = await registerTaskFile({ token: String(b.token ?? ""), taskId: String(b.taskId ?? ""), fileId: String(b.fileId ?? ""), filename: String(b.filename ?? ""), mimeType: String(b.mimeType ?? ""), bytes: Number(b.bytes) });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.error }, { status: 400 });
}
