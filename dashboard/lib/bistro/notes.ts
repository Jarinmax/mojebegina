// Zápisník bistra (Jarin 2. 12. 2026): myšlenky, důležité údaje, úkoly,
// hlasové poznámky, fotky a dokumenty k Zahradnímu Bistru Begina.
// Vidí jen Jaroslav a Lucie (isInvoiceIssuer). Nic se nemaže — jen archiv.
import "server-only";
import { get, put } from "@vercel/blob";
import { asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { bistroNoteFiles, bistroNotes } from "@/lib/db/schema";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { isNoteKind, NOTE_FILE_MAX_BYTES, noteFileKind } from "./notesShared";

export type NoteFile = { id: string; filename: string; mimeType: string; bytes: number };
export type Note = typeof bistroNotes.$inferSelect & { files: NoteFile[] };

const UUID = /^[0-9a-f-]{36}$/i;

export async function requireNotesAccess() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) return null;
  return ctx;
}

export async function notesTablesExist(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.bistro_note_files') IS NOT NULL AS present`);
  return (r.rows?.[0] as { present?: boolean } | undefined)?.present === true;
}

export async function listNotes(archived: boolean): Promise<Note[]> {
  const rows = await db
    .select()
    .from(bistroNotes)
    .where(archived ? isNotNull(bistroNotes.archivedAt) : isNull(bistroNotes.archivedAt))
    .orderBy(desc(bistroNotes.pinned), desc(bistroNotes.createdAt))
    .limit(500);
  if (rows.length === 0) return [];
  const files = await db
    .select({ id: bistroNoteFiles.id, noteId: bistroNoteFiles.noteId, filename: bistroNoteFiles.filename, mimeType: bistroNoteFiles.mimeType, bytes: bistroNoteFiles.bytes })
    .from(bistroNoteFiles)
    .where(inArray(bistroNoteFiles.noteId, rows.map((r) => r.id)))
    .orderBy(asc(bistroNoteFiles.createdAt));
  return rows.map((r) => ({ ...r, files: files.filter((f) => f.noteId === r.id) }));
}

const clean = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").trim().slice(0, max);
  return t.length ? t : null;
};

export async function createNote(input: { kind: string; title?: string | null; body?: string | null }, authorName: string | null): Promise<string | null> {
  const kind = isNoteKind(input.kind) ? input.kind : "myslenka";
  const [row] = await db
    .insert(bistroNotes)
    .values({ kind, title: clean(input.title, 200), body: clean(input.body, 20_000), authorName })
    .returning({ id: bistroNotes.id });
  return row.id;
}

export async function updateNote(id: string, input: { kind: string; title?: string | null; body?: string | null }, byName: string | null) {
  if (!UUID.test(id)) return false;
  await db
    .update(bistroNotes)
    .set({ kind: isNoteKind(input.kind) ? input.kind : "myslenka", title: clean(input.title, 200), body: clean(input.body, 20_000), updatedAt: new Date(), updatedByName: byName })
    .where(eq(bistroNotes.id, id));
  return true;
}

export async function setFlag(id: string, flag: "pinned" | "done" | "archived", on: boolean) {
  if (!UUID.test(id)) return false;
  const now = new Date();
  const set = flag === "pinned" ? { pinned: on } : flag === "done" ? { doneAt: on ? now : null } : { archivedAt: on ? now : null };
  await db.update(bistroNotes).set(set).where(eq(bistroNotes.id, id));
  return true;
}

export async function addFile(noteId: string, file: { filename: string; mimeType: string; bytes: Uint8Array }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(noteId)) return { ok: false, error: "Poznámka nenalezena." };
  const kind = noteFileKind(file.mimeType);
  if (!kind) return { ok: false, error: "Tenhle typ souboru neumím uložit (jde fotka, PDF, nahrávka nebo dokument)." };
  if (file.bytes.byteLength === 0 || file.bytes.byteLength > NOTE_FILE_MAX_BYTES) return { ok: false, error: "Soubor je prázdný nebo moc velký (max. 4 MB)." };
  const [note] = await db.select({ id: bistroNotes.id }).from(bistroNotes).where(eq(bistroNotes.id, noteId)).limit(1);
  if (!note) return { ok: false, error: "Poznámka nenalezena." };
  const ext = (file.filename.match(/\.[a-z0-9]{1,5}$/i)?.[0] ?? "").toLowerCase();
  const key = `bistro-zapisnik/${noteId}/${crypto.randomUUID()}${ext}`;
  try {
    await put(key, Buffer.from(file.bytes), { access: "private", contentType: file.mimeType, addRandomSuffix: false });
  } catch (error) {
    console.error("Zápisník: uložení souboru selhalo", error);
    return { ok: false, error: "Soubor se nepodařilo uložit do úložiště." };
  }
  const filename = file.filename.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 120) || "soubor";
  await db.insert(bistroNoteFiles).values({ noteId, storageKey: key, filename, mimeType: file.mimeType, bytes: file.bytes.byteLength });
  return { ok: true };
}

export async function openFile(fileId: string): Promise<{ filename: string; mimeType: string; stream: ReadableStream<Uint8Array> } | null> {
  if (!UUID.test(fileId)) return null;
  const [row] = await db.select().from(bistroNoteFiles).where(eq(bistroNoteFiles.id, fileId)).limit(1);
  if (!row) return null;
  const blob = await get(row.storageKey, { access: "private" });
  if (!blob || blob.statusCode !== 200 || !blob.stream) return null;
  return { filename: row.filename, mimeType: row.mimeType, stream: blob.stream };
}


/** Dokument nahraný asistentem (Lucie 10. 12. 2026): nový záznam + soubor.
 *  Stejný soubor (podle SHA-256 v klíči úložiště) se nezapíše dvakrát. */
export async function storeNoteUpload(input: {
  sha256: string;
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  kind: string;
  title: string;
  body: string | null;
  authorName: string;
}): Promise<{ ok: true; noteId: string; duplicate: boolean } | { ok: false; error: string }> {
  if (!(await notesTablesExist())) return { ok: false, error: "Zápisník ještě není v databázi připravený." };
  if (!noteFileKind(input.mimeType)) return { ok: false, error: "Tenhle typ souboru neumím uložit." };
  const tag = input.sha256.slice(0, 32);
  const dup = await db.execute(sql`SELECT note_id FROM bistro_note_files WHERE storage_key LIKE ${`bistro-zapisnik/%/${tag}%`} LIMIT 1`);
  const dupId = (dup.rows[0] as { note_id?: string } | undefined)?.note_id;
  if (dupId) return { ok: true, noteId: dupId, duplicate: true };
  const noteId = await createNote({ kind: input.kind, title: input.title, body: input.body }, input.authorName);
  if (!noteId) return { ok: false, error: "Záznam se nepodařilo založit." };
  const ext = (input.filename.match(/\.[a-z0-9]{1,5}$/i)?.[0] ?? "").toLowerCase();
  const key = `bistro-zapisnik/${noteId}/${tag}${ext}`;
  try {
    await put(key, Buffer.from(input.bytes), { access: "private", contentType: input.mimeType, addRandomSuffix: false, allowOverwrite: true });
  } catch (error) {
    console.error("Zápisník: uložení souboru od asistenta selhalo", error);
    return { ok: false, error: "Soubor se nepodařilo uložit do úložiště." };
  }
  const filename = input.filename.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 120) || "soubor";
  await db.insert(bistroNoteFiles).values({ noteId, storageKey: key, filename, mimeType: input.mimeType, bytes: input.bytes.byteLength });
  return { ok: true, noteId, duplicate: false };
}
