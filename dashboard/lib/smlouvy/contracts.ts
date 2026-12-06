import "server-only";
// Smlouvy a dohody (Lucie 5. 12. 2026) – čtení a zápis. Jen Jaroslav a Lucie
// (isInvoiceIssuer, stejně jako Ekonomika). Nic se nemaže: ukončená smlouva
// dostane stav „ended“ a je v Archivu. Smlouvy, které vlákna uložila do
// Projektu (oblast smlouvy, výstupy), se ukazují samy; po úpravě se zapíšou.
import { get } from "@vercel/blob";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import {
  CONTRACT_MIME,
  CONTRACT_PATH,
  FOLDER_SLUGS,
  guessFolder,
  guessStatus,
  supersededIds,
  type Contract,
  type ContractFolder,
  type ContractStatus,
} from "./shared";

export class ContractAccessError extends Error {}

export async function requireContractAccess() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) throw new ContractAccessError("Smlouvy smí vidět jen Jaroslav a Lucie.");
  return ctx;
}

export async function contractsTableExists(): Promise<boolean> {
  const r = await db.execute(sql`SELECT to_regclass('public.contracts') IS NOT NULL AS ok`);
  return Boolean((r.rows[0] as { ok?: boolean } | undefined)?.ok);
}

type Row = {
  id: string;
  folder: string;
  title: string;
  party: string | null;
  status: string;
  valid_from: string | null;
  valid_to: string | null;
  payment: string | null;
  notice_period: string | null;
  note: string | null;
  item: string | null;
  storage_key: string | null;
  external_url: string | null;
  project_entry_id: string | null;
};

const fileHref = (id: string) => `/rizeni-firmy/smlouvy/soubor/${id}`;

export async function listContracts(): Promise<Contract[]> {
  await requireContractAccess();
  const exists = await contractsTableExists();
  const rows = exists
    ? ((await db.execute(sql`
        SELECT id, folder, title, party, status, valid_from::text, valid_to::text, payment, notice_period, note, item, storage_key, external_url, project_entry_id
        FROM contracts ORDER BY coalesce(valid_from, created_at::date) DESC, title`)).rows as Row[])
    : [];
  const linked = new Set(rows.map((r) => r.project_entry_id).filter(Boolean));
  const project = (await db.execute(sql`
      SELECT id, title, url, entry_date::text AS entry_date FROM project_entries
      WHERE area = 'smlouvy' AND kind = 'output' AND deleted_at IS NULL AND url IS NOT NULL AND coalesce(title, '') <> ''
      ORDER BY created_at DESC LIMIT 200`)).rows as Array<{ id: string; title: string; url: string; entry_date: string }>;

  const fromRows: Contract[] = rows.map((r) => ({
    id: r.id,
    rowId: r.id,
    projectEntryId: r.project_entry_id,
    folder: (FOLDER_SLUGS.includes(r.folder) ? r.folder : "ostatni") as ContractFolder,
    title: r.title,
    party: r.party,
    status: r.status as ContractStatus,
    validFrom: r.valid_from,
    validTo: r.valid_to,
    payment: r.payment,
    noticePeriod: r.notice_period,
    note: r.note,
    item: r.item,
    fileUrl: r.storage_key ? fileHref(r.id) : r.external_url,
    source: r.project_entry_id ? "project" : "upload",
  }));
  const unlinked = project.filter((p) => !linked.has(p.id));
  const older = supersededIds(unlinked.map((p) => ({ id: p.id, title: p.title })));
  const fromProject: Contract[] = unlinked
    .map((p) => {
      const title = p.title.replace(/\s*\((PDF|pdf)\)\s*$/, "");
      return {
        id: `p-${p.id}`,
        rowId: null,
        projectEntryId: p.id,
        folder: guessFolder(title),
        title,
        party: null,
        status: guessStatus(title),
        validFrom: null,
        validTo: null,
        payment: null,
        noticePeriod: null,
        note: null,
        fileUrl: p.url,
        source: "project" as const,
        superseded: older.has(p.id),
      };
    });
  return [...fromRows, ...fromProject];
}

export type ContractInput = {
  rowId: string | null;
  projectEntryId: string | null;
  folder: string;
  title: string;
  party: string;
  status: string;
  validFrom: string;
  validTo: string;
  payment: string;
  noticePeriod: string;
  note: string;
  item?: string;
  file: { pathname: string; filename: string; mimeType: string } | null;
  externalUrl: string | null;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const orNull = (s: string) => (s.trim() ? s.trim().slice(0, 500) : null);

export async function saveContract(input: ContractInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireContractAccess();
  if (!(await contractsTableExists())) return { ok: false, error: "Smlouvy se ještě zakládají, zkuste to za pár minut." };
  if (!FOLDER_SLUGS.includes(input.folder)) return { ok: false, error: "Vyberte složku." };
  if (!["draft", "signed", "ended"].includes(input.status)) return { ok: false, error: "Vyberte stav smlouvy." };
  const title = input.title.trim().slice(0, 200);
  if (!title) return { ok: false, error: "Vyplňte název smlouvy." };
  for (const d of [input.validFrom, input.validTo]) if (d && !DATE.test(d)) return { ok: false, error: "Datum není ve správném tvaru." };
  if (input.validFrom && input.validTo && input.validTo < input.validFrom) return { ok: false, error: "Konec platnosti je dřív než začátek." };
  const file = input.file;
  if (file) {
    if (!CONTRACT_PATH.test(file.pathname)) return { ok: false, error: "Neplatný soubor." };
    if (!(CONTRACT_MIME as readonly string[]).includes(file.mimeType)) return { ok: false, error: "Nahrát jde jen PDF nebo fotku." };
    const blob = await get(file.pathname, { access: "private" });
    if (!blob || blob.statusCode !== 200) return { ok: false, error: "Soubor se nepodařilo najít, nahrajte ho znovu." };
  }
  const who = ctx.name ?? null;
  const vals = {
    folder: input.folder,
    title,
    party: orNull(input.party),
    status: input.status,
    validFrom: input.validFrom || null,
    validTo: input.validTo || null,
    payment: orNull(input.payment),
    notice: orNull(input.noticePeriod),
    note: orNull(input.note),
    item: orNull(input.item ?? ""),
  };
  if (input.rowId) {
    const r = await db.execute(sql`
      UPDATE contracts SET folder = ${vals.folder}, title = ${vals.title}, party = ${vals.party}, status = ${vals.status},
        valid_from = ${vals.validFrom}::date, valid_to = ${vals.validTo}::date, payment = ${vals.payment}, notice_period = ${vals.notice},
        note = ${vals.note}, item = ${vals.item}, updated_at = now(),
        reminded_at = CASE WHEN valid_to IS DISTINCT FROM ${vals.validTo}::date THEN NULL ELSE reminded_at END
        ${file ? sql`, storage_key = ${file.pathname}, filename = ${file.filename.slice(0, 200)}, mime_type = ${file.mimeType}` : sql``}
      WHERE id = ${input.rowId}::uuid RETURNING id`);
    const id = (r.rows[0] as { id?: string } | undefined)?.id;
    return id ? { ok: true, id } : { ok: false, error: "Smlouva nebyla nalezena." };
  }
  const r = await db.execute(sql`
    INSERT INTO contracts (folder, title, party, status, valid_from, valid_to, payment, notice_period, note, item, storage_key, filename, mime_type, external_url, project_entry_id, created_by_name)
    VALUES (${vals.folder}, ${vals.title}, ${vals.party}, ${vals.status}, ${vals.validFrom}::date, ${vals.validTo}::date, ${vals.payment}, ${vals.notice}, ${vals.note}, ${vals.item},
      ${file?.pathname ?? null}, ${file?.filename.slice(0, 200) ?? null}, ${file?.mimeType ?? null}, ${input.externalUrl}, ${input.projectEntryId}::uuid, ${who})
    ON CONFLICT DO NOTHING RETURNING id`);
  const id = (r.rows[0] as { id?: string } | undefined)?.id;
  return id ? { ok: true, id } : { ok: false, error: "Tahle smlouva už je uložená – obnovte stránku." };
}

export async function openContractFile(id: string): Promise<{ filename: string; mimeType: string; stream: ReadableStream<Uint8Array> } | null> {
  await requireContractAccess();
  const r = await db.execute(sql`SELECT storage_key, filename, mime_type FROM contracts WHERE id = ${id}::uuid`);
  const row = r.rows[0] as { storage_key: string | null; filename: string | null; mime_type: string | null } | undefined;
  if (!row?.storage_key) return null;
  const blob = await get(row.storage_key, { access: "private" });
  if (!blob || blob.statusCode !== 200) return null;
  return { filename: row.filename ?? "smlouva", mimeType: row.mime_type ?? "application/octet-stream", stream: blob.stream };
}

/** Uloží smlouvu nahranou asistentem (soubor už je ověřený podle podepsaného odkazu). */
export async function storeContractUpload(input: {
  storageKey: string;
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  folder: string;
  title: string;
  item: string | null;
  party: string | null;
  status: string;
  validFrom: string | null;
  validTo: string | null;
  payment: string | null;
  noticePeriod: string | null;
  note: string | null;
  createdByName: string;
}): Promise<{ ok: true; id: string | null; duplicate: boolean } | { ok: false; error: string }> {
  if (!(await contractsTableExists())) return { ok: false, error: "Smlouvy ještě nejsou v databázi připravené." };
  const existing = await db.execute(sql`SELECT id FROM contracts WHERE storage_key = ${input.storageKey} LIMIT 1`);
  const dupId = (existing.rows[0] as { id?: string } | undefined)?.id;
  if (dupId) return { ok: true, id: dupId, duplicate: true };
  const { put } = await import("@vercel/blob");
  await put(input.storageKey, Buffer.from(input.bytes), { access: "private", contentType: input.mimeType, addRandomSuffix: false, allowOverwrite: true });
  const r = await db.execute(sql`
    INSERT INTO contracts (folder, title, party, status, valid_from, valid_to, payment, notice_period, note, item, storage_key, filename, mime_type, created_by_name)
    VALUES (${input.folder}, ${input.title}, ${input.party}, ${input.status}, ${input.validFrom}::date, ${input.validTo}::date, ${input.payment},
      ${input.noticePeriod}, ${input.note}, ${input.item}, ${input.storageKey}, ${input.filename.slice(0, 200)}, ${input.mimeType}, ${input.createdByName})
    ON CONFLICT DO NOTHING RETURNING id`);
  const id = (r.rows[0] as { id?: string } | undefined)?.id ?? null;
  return { ok: true, id, duplicate: !id };
}
