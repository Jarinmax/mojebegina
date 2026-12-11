import "server-only";
// EET 2.0 – evidence tržeb z Prodeje na místě (Lucie 11. 12. 2026).
// Každá tržba se nejdřív zapíše do eet_trzby (nic se nemaže), pak odešle. Když EET neodpoví
// nebo chybí certifikát, zůstane „pending“ a cron /api/cron/eet ji zkusí znovu (každých 15 min).
// Tržby před 1. 1. 2027 se neevidují (povinnost od 1. 1. 2027, zákon 180/2026 Sb.).
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { eetSecret, openKey } from "./certCore";
import { buildSignedTrzba, newUuid, sendTrzba, type EetResult } from "./soap";

export const EET_START = new Date("2027-01-01T00:00:00+01:00");
export const EET_ID_POKL = "MojeBegina-Prodej";
const MAX_ATTEMPTS = 60;

export function eetEnv(): "playground" | "production" {
  return process.env.EET_ENV === "playground" ? "playground" : "production";
}

type CertWithKey = { eic: string; idJednotky: string; certPem: string; keyPem: string };

async function activeCert(): Promise<CertWithKey | null> {
  const ok = (await db.execute(sql`SELECT to_regclass('public.eet_certificates') IS NOT NULL AS ok`)).rows[0] as { ok: boolean } | undefined;
  if (!ok?.ok) return null;
  const row = (await db.execute(sql`SELECT eic, id_jednotky, cert_pem, key_enc FROM eet_certificates WHERE active ORDER BY uploaded_at DESC LIMIT 1`)).rows[0] as
    | { eic: string; id_jednotky: string; cert_pem: string; key_enc: string }
    | undefined;
  if (!row) return null;
  return { eic: row.eic, idJednotky: row.id_jednotky, certPem: row.cert_pem, keyPem: openKey(row.key_enc, eetSecret()) };
}

export type EetSaleStatus =
  | { status: "confirmed"; pok: string }
  | { status: "pending"; reason: string }
  | { status: "skipped"; reason: string };

/** Zapíše tržbu a hned ji zkusí odeslat. Nikdy nevyhodí chybu – prodej se kvůli EET nezastaví. */
export async function evidujTrzbu(input: { source: "prodej"; sourceId: string; poradCis: string; datTrzby: Date; celkTrzbaHal: number }): Promise<EetSaleStatus> {
  try {
    if (input.datTrzby < EET_START) return { status: "skipped", reason: "EET se eviduje od 1. 1. 2027" };
    const cert = await activeCert();
    const inserted = (await db.execute(sql`
      INSERT INTO eet_trzby (source, source_id, eic, id_jednotky, id_pokl, porad_cis, dat_trzby, celk_trzba_hal)
      VALUES (${input.source}, ${input.sourceId}, ${cert?.eic ?? ""}, ${cert?.idJednotky ?? ""}, ${EET_ID_POKL}, ${input.poradCis}, ${input.datTrzby.toISOString()}, ${input.celkTrzbaHal})
      ON CONFLICT (source, source_id) DO NOTHING RETURNING id`)).rows[0] as { id: string } | undefined;
    if (!inserted) return { status: "pending", reason: "tržba už je zapsaná" };
    if (!cert) {
      await db.execute(sql`UPDATE eet_trzby SET last_error = 'Chybí pokladní certifikát (Řízení firmy → EET)' WHERE id = ${inserted.id}`);
      return { status: "pending", reason: "chybí certifikát – odešle se, až ho nahrajete" };
    }
    return await sendRow(inserted.id, cert);
  } catch (e) {
    console.error("EET: tržbu se nepodařilo zapsat/odeslat", e instanceof Error ? e.message.slice(0, 200) : e);
    return { status: "pending", reason: "chyba při odesílání – zkusí se znovu" };
  }
}

async function sendRow(id: string, cert: CertWithKey): Promise<EetSaleStatus> {
  const row = (await db.execute(sql`SELECT id_pokl, porad_cis, dat_trzby, celk_trzba_hal, attempts, status FROM eet_trzby WHERE id = ${id}`)).rows[0] as
    | { id_pokl: string; porad_cis: string; dat_trzby: string; celk_trzba_hal: number; attempts: number; status: string }
    | undefined;
  if (!row || row.status === "confirmed") return { status: "pending", reason: "není co odeslat" };
  const now = new Date();
  const xml = buildSignedTrzba(
    { eicPopl: cert.eic, idJednotky: cert.idJednotky, idPokl: row.id_pokl, poradCis: row.porad_cis, datTrzby: new Date(row.dat_trzby), celkTrzbaHal: Number(row.celk_trzba_hal) },
    { uuid: newUuid(), datOdesl: now, prvniZaslani: Number(row.attempts) === 0 },
    cert,
  );
  const r: EetResult = await sendTrzba(xml, eetEnv());
  if (r.ok) {
    await db.execute(sql`UPDATE eet_trzby SET status = 'confirmed', pok = ${r.pok}, eic = ${cert.eic}, id_jednotky = ${cert.idJednotky},
      attempts = attempts + 1, first_sent_at = COALESCE(first_sent_at, now()), confirmed_at = now(), last_error = NULL,
      response = ${JSON.stringify({ datPrij: r.datPrij, warnings: r.warnings, env: eetEnv() })}::jsonb WHERE id = ${id}`);
    return { status: "confirmed", pok: r.pok };
  }
  // Trvalá chyba (špatná data) → 'error', dočasná → zůstává 'pending' pro cron.
  const status = r.temporary ? "pending" : "error";
  await db.execute(sql`UPDATE eet_trzby SET status = ${status}, attempts = attempts + 1, first_sent_at = COALESCE(first_sent_at, now()),
    eic = ${cert.eic}, id_jednotky = ${cert.idJednotky}, last_error = ${(r.kod === "sit" ? "EET neodpovídá – zkusí se znovu" : `${r.text} (kód ${r.kod})`).slice(0, 500)} WHERE id = ${id}`);
  return { status: "pending", reason: r.temporary ? "EET neodpovídá – zkusí se znovu" : `EET odmítlo: ${r.text}` };
}

/** Cron: znovu odeslat nepotvrzené tržby. */
export async function retryPendingTrzby(limit = 20): Promise<{ tried: number; confirmed: number; skippedNoCert: boolean }> {
  const ok = (await db.execute(sql`SELECT to_regclass('public.eet_trzby') IS NOT NULL AS ok`)).rows[0] as { ok: boolean } | undefined;
  if (!ok?.ok) return { tried: 0, confirmed: 0, skippedNoCert: false };
  const rows = (await db.execute(sql`SELECT id FROM eet_trzby WHERE status = 'pending' AND attempts < ${MAX_ATTEMPTS} ORDER BY created_at LIMIT ${limit}`)).rows as { id: string }[];
  if (!rows.length) return { tried: 0, confirmed: 0, skippedNoCert: false };
  const cert = await activeCert();
  if (!cert) return { tried: 0, confirmed: 0, skippedNoCert: true };
  let confirmed = 0;
  for (const r of rows) if ((await sendRow(r.id, cert)).status === "confirmed") confirmed++;
  return { tried: rows.length, confirmed, skippedNoCert: false };
}

/** Ověřovací režim (overeni=true): zkontroluje certifikát a spojení, tržbu nezaeviduje. */
export async function verifyEetConnection(): Promise<{ ok: boolean; text: string }> {
  const cert = await activeCert();
  if (!cert) return { ok: false, text: "Certifikát zatím není nahraný." };
  const xml = buildSignedTrzba(
    { eicPopl: cert.eic, idJednotky: cert.idJednotky, idPokl: EET_ID_POKL, poradCis: `OVERENI-${Date.now()}`, datTrzby: new Date(), celkTrzbaHal: 100 },
    { uuid: newUuid(), datOdesl: new Date(), prvniZaslani: true, overeni: true },
    cert,
  );
  const r = await sendTrzba(xml, eetEnv());
  // V ověřovacím režimu EET vrací „chybu“ s kódem 0 = zpráva by byla přijata.
  if (r.ok || r.kod === "0") return { ok: true, text: "Spojení s EET funguje – certifikát i číslo jednotky jsou v pořádku." };
  return { ok: false, text: `EET odpovědělo: ${r.text} (kód ${r.kod})` };
}

export type EetTrzbaRow = { id: string; poradCis: string; datTrzby: string; celkTrzbaHal: number; status: string; pok: string | null; lastError: string | null; attempts: number };

export async function listTrzby(limit = 30): Promise<EetTrzbaRow[]> {
  const ok = (await db.execute(sql`SELECT to_regclass('public.eet_trzby') IS NOT NULL AS ok`)).rows[0] as { ok: boolean } | undefined;
  if (!ok?.ok) return [];
  const rows = (await db.execute(sql`SELECT id, porad_cis, dat_trzby, celk_trzba_hal, status, pok, last_error, attempts FROM eet_trzby ORDER BY dat_trzby DESC LIMIT ${limit}`)).rows as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id), poradCis: String(r.porad_cis), datTrzby: new Date(String(r.dat_trzby)).toISOString(), celkTrzbaHal: Number(r.celk_trzba_hal),
    status: String(r.status), pok: r.pok ? String(r.pok) : null, lastError: r.last_error ? String(r.last_error) : null, attempts: Number(r.attempts),
  }));
}
