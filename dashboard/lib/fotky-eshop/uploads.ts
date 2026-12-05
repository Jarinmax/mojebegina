// Fotky na e-shop nahrané asistentem (Lucie 5. 12. 2026) — uložení a čtení.
// Soubor jde do privátního Blobu, řádek do media_uploads. Nic se nemaže:
// nový soubor se stejným názvem ve stejné složce nahradí starší a ten jde do Archivu.
import "server-only";
import { put, get } from "@vercel/blob";
import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { mediaUploads } from "@/lib/db/schema";

export type MediaUploadItem = { id: string; groupKey: string; filename: string; mimeType: string; uploadedAt: string; archived: boolean; href: string };

async function tableExists(): Promise<boolean> {
  const result = await db.execute(sql`SELECT to_regclass('public.media_uploads') IS NOT NULL AS present`);
  const row = (result.rows?.[0] ?? null) as { present?: boolean } | null;
  return row?.present === true;
}

export async function storeMediaUpload(input: {
  userId: string;
  uploaderName: string;
  groupKey: string;
  filename: string;
  mimeType: string;
  sha256: string;
  bytes: Uint8Array;
}): Promise<{ ok: true; id: string; duplicate: boolean; replaced: number } | { ok: false; error: string }> {
  if (!(await tableExists())) return { ok: false, error: "Nahrávání fotek ještě není v databázi připravené." };
  const [dup] = await db
    .select({ id: mediaUploads.id })
    .from(mediaUploads)
    .where(and(eq(mediaUploads.groupKey, input.groupKey), eq(mediaUploads.sha256, input.sha256)))
    .limit(1);
  if (dup) return { ok: true, id: dup.id, duplicate: true, replaced: 0 };
  const storageKey = `fotky-eshop/${input.groupKey}/${input.sha256.slice(0, 12)}-${input.filename}`;
  await put(storageKey, Buffer.from(input.bytes), { access: "private", contentType: input.mimeType, addRandomSuffix: false, allowOverwrite: true });
  const [row] = await db
    .insert(mediaUploads)
    .values({
      groupKey: input.groupKey,
      filename: input.filename,
      storageKey,
      mimeType: input.mimeType,
      sizeBytes: input.bytes.byteLength,
      sha256: input.sha256,
      uploadedByUserId: input.userId,
      uploadedByName: input.uploaderName,
    })
    .returning({ id: mediaUploads.id });
  const replaced = await db
    .update(mediaUploads)
    .set({ archivedAt: new Date() })
    .where(and(eq(mediaUploads.groupKey, input.groupKey), eq(mediaUploads.filename, input.filename), ne(mediaUploads.id, row.id), isNull(mediaUploads.archivedAt)))
    .returning({ id: mediaUploads.id });
  return { ok: true, id: row.id, duplicate: false, replaced: replaced.length };
}

export async function listMediaUploads(): Promise<MediaUploadItem[]> {
  if (!(await tableExists())) return [];
  const rows = await db
    .select({ id: mediaUploads.id, groupKey: mediaUploads.groupKey, filename: mediaUploads.filename, mimeType: mediaUploads.mimeType, uploadedAt: mediaUploads.uploadedAt, archivedAt: mediaUploads.archivedAt })
    .from(mediaUploads)
    .orderBy(desc(mediaUploads.uploadedAt));
  return rows.map((r) => ({
    id: r.id,
    groupKey: r.groupKey,
    filename: r.filename,
    mimeType: r.mimeType,
    uploadedAt: r.uploadedAt.toISOString(),
    archived: r.archivedAt !== null,
    href: `/api/fotky/soubor/${r.id}`,
  }));
}

export async function openMediaUpload(id: string): Promise<{ filename: string; mimeType: string; stream: ReadableStream<Uint8Array> } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await tableExists())) return null;
  const [row] = await db.select({ storageKey: mediaUploads.storageKey, filename: mediaUploads.filename, mimeType: mediaUploads.mimeType }).from(mediaUploads).where(eq(mediaUploads.id, id)).limit(1);
  if (!row) return null;
  const blob = await get(row.storageKey, { access: "private" });
  if (!blob || blob.statusCode !== 200) return null;
  return { filename: row.filename, mimeType: row.mimeType, stream: blob.stream };
}
