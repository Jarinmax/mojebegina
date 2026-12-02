// Organizér 1.0 — úložiště dokumentů nástěnek (organizer_docs). Volající ověřuje přístup přes resolveBoard.
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import type { AuthContext } from "@/lib/data/types";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";

// Krok 2: nástěnky Jarina a Lucie. Klíč nástěnky = stabilní userId.
export const BOARDS: Record<string, string> = {
  jarin: "de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c",
  lucie: "f9f93f03-92b0-4724-becd-c0a3576b5275",
};

/** Vrátí board (userId) nebo null, když na něj přihlášený nemá právo. Lucie i Jarin vidí obě nástěnky. */
export function resolveBoard(ctx: AuthContext, pro: string | null): string | null {
  if (!ctx || !isInvoiceIssuer(ctx)) return null;
  if (!pro) return ctx.userId;
  return BOARDS[pro] ?? null;
}

export const PATH_RE = /^(days\/\d{4}-\d{2}-\d{2}|money\/plan)$/;

export async function loadDoc(board: string, path: string): Promise<unknown | null> {
  const r = await db.execute(sql`SELECT data FROM organizer_docs WHERE board = ${board} AND path = ${path}`);
  const row = (r.rows?.[0] ?? null) as { data?: unknown } | null;
  return row?.data ?? null;
}

export async function listDocs(board: string, prefix: string): Promise<{ id: string; data: unknown }[]> {
  const r = await db.execute(
    sql`SELECT path, data FROM organizer_docs WHERE board = ${board} AND path LIKE ${prefix + "/%"} AND path >= ${prefix + "/" + new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)} ORDER BY path`,
  );
  return ((r.rows ?? []) as { path: string; data: unknown }[]).map((x) => ({ id: x.path.slice(prefix.length + 1), data: x.data }));
}

export async function saveDoc(board: string, path: string, data: unknown, by: string): Promise<void> {
  const json = JSON.stringify(data);
  await db.execute(sql`INSERT INTO organizer_docs (board, path, data, updated_by, updated_at)
    VALUES (${board}, ${path}, ${json}::jsonb, ${by}, now())
    ON CONFLICT (board, path) DO UPDATE SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, updated_at = now()`);
}
