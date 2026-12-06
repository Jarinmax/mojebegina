import "server-only";
// Certifikáty a specifikace surovin (Lucie 6. 12. 2026) – čtení a zápis. Vidí každý,
// kdo má přístup do Výroby (requireOrderContext). Nahrává asistent (jen Jaroslav a Lucie).
import { get, put } from "@vercel/blob";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { requireOrderContext } from "@/lib/data/orders";
import type { IngredientCertificate } from "./certificatesShared";

export async function certificatesTableExists(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.ingredient_certificates') IS NOT NULL AS ok`);
  return Boolean((r.rows[0] as { ok?: boolean } | undefined)?.ok);
}

type Row = { id: string; category: string; item: string; supplier: string | null; title: string; batch: string | null; best_before: string | null; note: string | null; archived: boolean };

export async function listCertificates(): Promise<IngredientCertificate[]> {
  await requireOrderContext();
  if (!(await certificatesTableExists())) return [];
  const r = await db.execute(sql`
    SELECT id, category, item, supplier, title, batch, best_before::text, note, archived
    FROM ingredient_certificates ORDER BY created_at DESC`);
  return (r.rows as Row[]).map((x) => ({
    id: x.id,
    category: x.category,
    item: x.item,
    supplier: x.supplier,
    title: x.title,
    batch: x.batch,
    bestBefore: x.best_before,
    note: x.note,
    archived: x.archived,
    fileUrl: `/rizeni-firmy/vyroba/certifikaty/soubor/${x.id}`,
  }));
}

export async function openCertificateFile(id: string): Promise<{ filename: string; mimeType: string; stream: ReadableStream<Uint8Array> } | null> {
  await requireOrderContext();
  const r = await db.execute(sql`SELECT storage_key, filename, mime_type FROM ingredient_certificates WHERE id = ${id}::uuid`);
  const row = r.rows[0] as { storage_key: string; filename: string; mime_type: string } | undefined;
  if (!row) return null;
  const blob = await get(row.storage_key, { access: "private" });
  if (!blob || blob.statusCode !== 200) return null;
  return { filename: row.filename, mimeType: row.mime_type, stream: blob.stream };
}

/** Uloží dokument nahraný asistentem. Stejný soubor podruhé = duplicate. Starší dokument se stejnou surovinou a názvem jde do archivu. */
export async function storeCertificate(input: {
  storageKey: string;
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  category: string;
  item: string;
  supplier: string | null;
  title: string;
  batch: string | null;
  bestBefore: string | null;
  note: string | null;
  createdByName: string;
}): Promise<{ ok: true; id: string | null; duplicate: boolean } | { ok: false; error: string }> {
  if (!(await certificatesTableExists())) return { ok: false, error: "Certifikáty ještě nejsou v databázi připravené." };
  const dup = await db.execute(sql`SELECT id FROM ingredient_certificates WHERE storage_key = ${input.storageKey} LIMIT 1`);
  const dupId = (dup.rows[0] as { id?: string } | undefined)?.id;
  if (dupId) return { ok: true, id: dupId, duplicate: true };
  await put(input.storageKey, Buffer.from(input.bytes), { access: "private", contentType: input.mimeType, addRandomSuffix: false, allowOverwrite: true });
  const r = await db.execute(sql`
    INSERT INTO ingredient_certificates (category, item, supplier, title, batch, best_before, note, storage_key, filename, mime_type, created_by_name)
    VALUES (${input.category}, ${input.item}, ${input.supplier}, ${input.title}, ${input.batch}, ${input.bestBefore}::date, ${input.note},
      ${input.storageKey}, ${input.filename.slice(0, 200)}, ${input.mimeType}, ${input.createdByName})
    ON CONFLICT DO NOTHING RETURNING id`);
  const id = (r.rows[0] as { id?: string } | undefined)?.id ?? null;
  if (id) {
    await db.execute(sql`UPDATE ingredient_certificates SET archived = true
      WHERE id <> ${id}::uuid AND archived = false AND category = ${input.category} AND item = ${input.item} AND title = ${input.title}`);
  }
  return { ok: true, id, duplicate: !id };
}
