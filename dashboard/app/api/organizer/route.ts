// Organizér 1.0 — čtení/zápis dokumentů nástěnky (days/RRRR-MM-DD, money/plan). Jen Jarin a Lucie.
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/data/authContext";
import { PATH_RE, listDocs, loadDoc, resolveBoard, saveDoc } from "@/lib/organizer/store";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });

function sameOrigin(req: Request): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(origin).host === host; } catch { return false; }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ctx = await getAuthContext();
  if (!ctx) return json({ error: "Přihlaste se prosím." }, 401);
  const board = resolveBoard(ctx, url.searchParams.get("pro"));
  if (!board) return json({ error: "K této nástěnce nemáte přístup." }, 403);
  const collection = url.searchParams.get("collection");
  if (collection === "days") return json({ docs: await listDocs(board, "days") });
  const path = url.searchParams.get("path") ?? "";
  if (!PATH_RE.test(path)) return json({ error: "Neplatná cesta." }, 400);
  return json({ data: await loadDoc(board, path) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Nepovolený požadavek." }, 403);
  const url = new URL(req.url);
  const ctx = await getAuthContext();
  if (!ctx) return json({ error: "Přihlaste se prosím." }, 401);
  const board = resolveBoard(ctx, url.searchParams.get("pro"));
  if (!board) return json({ error: "K této nástěnce nemáte přístup." }, 403);
  let body: { path?: unknown; data?: unknown };
  try { body = await req.json(); } catch { return json({ error: "Neplatný požadavek." }, 400); }
  const path = typeof body.path === "string" ? body.path : "";
  if (!PATH_RE.test(path) || typeof body.data !== "object" || body.data === null) return json({ error: "Neplatná data." }, 400);
  if (JSON.stringify(body.data).length > 200_000) return json({ error: "Příliš velká data." }, 413);
  await saveDoc(board, path, body.data, ctx.userId);
  return json({ ok: true });
}
