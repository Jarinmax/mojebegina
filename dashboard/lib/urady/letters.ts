import "server-only";
// Úřady a dopisy (Lucie 7. 12. 2026) – čtení a zápis. Jen Jaroslav a Lucie
// (isInvoiceIssuer, jako Ekonomika a Smlouvy). Nic se nemaže: vyřízený dopis
// dostane archived = true.
import { get, put } from "@vercel/blob";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { LETTER_MIME, LETTER_PATH, validateLetter, type LetterFolder, type OfficialLetter } from "./shared";

export class LetterAccessError extends Error {}

export async function requireLetterAccess() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) throw new LetterAccessError("Úřední dopisy smí vidět jen Jaroslav a Lucie.");
  return ctx;
}

export async function lettersTableExists(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.official_letters') IS NOT NULL AS ok`);
  return Boolean((r.rows[0] as { ok?: boolean } | undefined)?.ok);
}

type Row = {
  id: string; folder: string; title: string; sender: string | null; delivered_on: string | null; reference: string | null; vs: string | null;
  deadline_on: string | null; deadline_note: string | null; note: string | null; storage_key: string | null; archived: boolean;
};

export async function listLetters(): Promise<OfficialLetter[]> {
  await requireLetterAccess();
  if (!(await lettersTableExists())) return [];
  const r = await db.execute(sql`
    SELECT id, folder, title, sender, delivered_on::text, reference, vs, deadline_on::text, deadline_note, note, storage_key, archived
    FROM official_letters ORDER BY delivered_on DESC NULLS LAST, created_at DESC`);
  return (r.rows as Row[]).map((x) => ({
    id: x.id,
    folder: x.folder as LetterFolder,
    title: x.title,
    sender: x.sender,
    deliveredOn: x.delivered_on,
    reference: x.reference,
    vs: x.vs,
    deadlineOn: x.deadline_on,
    deadlineNote: x.deadline_note,
    note: x.note,
    fileUrl: x.storage_key ? `/rizeni-firmy/urady/soubor/${x.id}` : null,
    archived: x.archived,
  }));
}

export async function saveLetter(input: Record<string, unknown> & { id: string | null; file: { pathname: string; filename: string; mimeType: string } | null }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireLetterAccess();
  if (!(await lettersTableExists())) return { ok: false, error: "Úřady a dopisy ještě nejsou v databázi připravené." };
  const v = validateLetter(input);
  if (!v.ok) return v;
  const file = input.file;
  if (file) {
    if (!LETTER_PATH.test(file.pathname)) return { ok: false, error: "Neplatný soubor." };
    if (!(LETTER_MIME as readonly string[]).includes(file.mimeType)) return { ok: false, error: "Nahrát jde jen PDF nebo fotku." };
    const blob = await get(file.pathname, { access: "private" });
    if (!blob || blob.statusCode !== 200) return { ok: false, error: "Soubor se nepodařilo najít, nahrajte ho znovu." };
  }
  const x = v.value;
  if (input.id) {
    const r = await db.execute(sql`
      UPDATE official_letters SET folder = ${x.folder}, title = ${x.title}, sender = ${x.sender}, delivered_on = ${x.deliveredOn}::date,
        reference = ${x.reference}, vs = ${x.vs}, deadline_on = ${x.deadlineOn}::date, deadline_note = ${x.deadlineNote}, note = ${x.note}, updated_at = now()
        ${file ? sql`, storage_key = ${file.pathname}, filename = ${file.filename.slice(0, 200)}, mime_type = ${file.mimeType}` : sql``}
      WHERE id = ${input.id}::uuid RETURNING id`);
    const id = (r.rows[0] as { id?: string } | undefined)?.id;
    return id ? { ok: true, id } : { ok: false, error: "Dopis nebyl nalezen." };
  }
  const r = await db.execute(sql`
    INSERT INTO official_letters (folder, title, sender, delivered_on, reference, vs, deadline_on, deadline_note, note, storage_key, filename, mime_type, created_by_name)
    VALUES (${x.folder}, ${x.title}, ${x.sender}, ${x.deliveredOn}::date, ${x.reference}, ${x.vs}, ${x.deadlineOn}::date, ${x.deadlineNote}, ${x.note},
      ${file?.pathname ?? null}, ${file?.filename.slice(0, 200) ?? null}, ${file?.mimeType ?? null}, ${ctx.name ?? null})
    ON CONFLICT DO NOTHING RETURNING id`);
  const id = (r.rows[0] as { id?: string } | undefined)?.id;
  return id ? { ok: true, id } : { ok: false, error: "Tenhle soubor už je uložený – obnovte stránku." };
}

export async function archiveLetter(id: string): Promise<void> {
  await requireLetterAccess();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await db.execute(sql`UPDATE official_letters SET archived = true, updated_at = now() WHERE id = ${id}::uuid`);
}

export async function openLetterFile(id: string): Promise<{ filename: string; mimeType: string; stream: ReadableStream<Uint8Array> } | null> {
  await requireLetterAccess();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await db.execute(sql`SELECT storage_key, filename, mime_type FROM official_letters WHERE id = ${id}::uuid`);
  const row = r.rows[0] as { storage_key: string | null; filename: string | null; mime_type: string | null } | undefined;
  if (!row?.storage_key) return null;
  const blob = await get(row.storage_key, { access: "private" });
  if (!blob || blob.statusCode !== 200) return null;
  return { filename: row.filename ?? "dopis", mimeType: row.mime_type ?? "application/octet-stream", stream: blob.stream };
}

/** Uloží dopis nahraný asistentem (soubor už je ověřený podle podepsaného odkazu). */
export async function storeLetterUpload(input: { storageKey: string; bytes: Uint8Array; mimeType: string; filename: string; fields: Record<string, unknown>; createdByName: string }): Promise<{ ok: true; id: string | null; duplicate: boolean } | { ok: false; error: string }> {
  if (!(await lettersTableExists())) return { ok: false, error: "Úřady a dopisy ještě nejsou v databázi připravené." };
  const v = validateLetter(input.fields);
  if (!v.ok) return v;
  const dup = await db.execute(sql`SELECT id FROM official_letters WHERE storage_key = ${input.storageKey} LIMIT 1`);
  const dupId = (dup.rows[0] as { id?: string } | undefined)?.id;
  if (dupId) return { ok: true, id: dupId, duplicate: true };
  await put(input.storageKey, Buffer.from(input.bytes), { access: "private", contentType: input.mimeType, addRandomSuffix: false, allowOverwrite: true });
  const x = v.value;
  const r = await db.execute(sql`
    INSERT INTO official_letters (folder, title, sender, delivered_on, reference, vs, deadline_on, deadline_note, note, storage_key, filename, mime_type, created_by_name)
    VALUES (${x.folder}, ${x.title}, ${x.sender}, ${x.deliveredOn}::date, ${x.reference}, ${x.vs}, ${x.deadlineOn}::date, ${x.deadlineNote}, ${x.note},
      ${input.storageKey}, ${input.filename.slice(0, 200)}, ${input.mimeType}, ${input.createdByName})
    ON CONFLICT DO NOTHING RETURNING id`);
  const id = (r.rows[0] as { id?: string } | undefined)?.id ?? null;
  return { ok: true, id, duplicate: !id };
}
